import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../../server/infrastructure/prisma";
import { getAuthenticatedSession } from "../../../server/auth/session";
import { hasThreeDecimalPlaces, hasTwoDecimalPlaces } from "../../../server/domain/money";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSchema = z.object({
  sku: z.string().trim().max(60).optional().default(""),
  imageUrl: z.string().trim().max(2_800_000).optional().default(""),
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().max(2000).optional().default(""),
  categoryId: z.string().min(1).optional().nullable(),
  category: z.string().trim().min(1).max(80).optional().default("Général"),
  unit: z.string().trim().min(1).max(24).default("pièce"),
  purchasePrice: z.number().finite().min(0).max(1_000_000_000).refine(hasTwoDecimalPlaces),
  sellingPrice: z.number().finite().min(0).max(1_000_000_000).refine(hasTwoDecimalPlaces),
  minimumStock: z.number().finite().min(0).max(1_000_000_000).refine(hasThreeDecimalPlaces).default(0),
  initialStock: z.number().finite().min(0).max(1_000_000_000).refine(hasThreeDecimalPlaces).default(0),
}).strict();
const updateSchema = createSchema.omit({ initialStock: true }).partial().extend({
  productId: z.string().min(1),
  status: z.enum(["ACTIVE", "ARCHIVED"]).optional(),
}).strict();

function originAllowed(request: NextRequest) {
  return request.headers.get("origin") === new URL(request.url).origin;
}

export async function GET() {
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  if (!session.permissions.includes("products.read")) return NextResponse.json({ error: "Permission insuffisante." }, { status: 403 });
  try {
    const [products, categories] = await Promise.all([
      prisma.product.findMany({
        where: { organizationId: session.company.id, status: "ACTIVE" },
        orderBy: { name: "asc" },
        select: {
          id: true, sku: true, name: true, description: true, imageUrl: true, isDemo: true,
          categoryId: true, category: true, unit: true, purchasePrice: true, sellingPrice: true,
          stockQuantity: true, minimumStock: true, updatedAt: true,
          categoryRecord: { select: { id: true, name: true, color: true } },
        },
      }),
      prisma.category.findMany({ where: { organizationId: session.company.id }, orderBy: { name: "asc" } }),
    ]);
    const response = NextResponse.json({
      products: products.map(p => ({
        id: p.id, sku: p.sku, name: p.name, description: p.description, imageUrl: p.imageUrl, isDemo: p.isDemo,
        categoryId: p.categoryId, category: p.categoryRecord?.name ?? p.category,
        unit: p.unit, purchasePrice: Number(p.purchasePrice), sellingPrice: Number(p.sellingPrice),
        stockQuantity: Number(p.stockQuantity), minimumStock: Number(p.minimumStock), updatedAt: p.updatedAt.toISOString(),
        lowStock: p.stockQuantity.lessThanOrEqualTo(p.minimumStock),
      })),
      categories,
    });
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch {
    return NextResponse.json({ error: "Catalogue indisponible." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  if (!originAllowed(request)) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  if (!session.permissions.includes("products.write")) return NextResponse.json({ error: "Permission insuffisante." }, { status: 403 });
  let input: z.infer<typeof createSchema>;
  try { input = createSchema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Informations produit invalides." }, { status: 400 }); }
  try {
    const created = await prisma.$transaction(async tx => {
      let categoryName = input.category;
      if (input.categoryId) {
        const category = await tx.category.findFirst({ where: { id: input.categoryId, organizationId: session.company.id } });
        if (!category) throw new Error("CATEGORY_NOT_FOUND");
        categoryName = category.name;
      }
      const product = await tx.product.create({
        data: {
          organizationId: session.company.id, sku: input.sku || `BTK-${randomUUID().slice(0, 8).toUpperCase()}`, name: input.name,
          imageUrl: input.imageUrl || null,
          description: input.description || null, category: categoryName, categoryId: input.categoryId || null,
          unit: input.unit, purchasePrice: input.purchasePrice, sellingPrice: input.sellingPrice,
          minimumStock: input.minimumStock, stockQuantity: input.initialStock,
        },
      });
      if (input.initialStock > 0) {
        await tx.stockMovement.create({
          data: { organizationId: session.company.id, productId: product.id, type: "INITIAL", quantity: input.initialStock, unitCost: input.purchasePrice, note: "Stock initial à la création" },
        });
      }
      await tx.auditLog.create({ data: { organizationId: session.company.id, actorUserId: session.user.id, action: "PRODUCT_CREATED", resource: "Product", resourceId: product.id } });
      return product;
    });
    return NextResponse.json({ created: true, product: { id: created.id, sku: created.sku, name: created.name } }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof Error && error.message === "CATEGORY_NOT_FOUND") return NextResponse.json({ error: "Catégorie introuvable." }, { status: 404 });
    if (error instanceof Error && error.message.includes("Unique constraint")) return NextResponse.json({ error: "Cette référence produit existe déjà." }, { status: 409 });
    return NextResponse.json({ error: "Création du produit impossible." }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!originAllowed(request)) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  if (!session.permissions.includes("products.write")) return NextResponse.json({ error: "Permission insuffisante." }, { status: 403 });
  let input: z.infer<typeof updateSchema>;
  try { input = updateSchema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Modification produit invalide." }, { status: 400 }); }
  try {
    const target = await prisma.product.findFirst({ where: { id: input.productId, organizationId: session.company.id, isDemo: false } });
    if (!target) return NextResponse.json({ error: "Produit introuvable." }, { status: 404 });
    let categoryName = input.categoryId === null ? "Général" : input.category;
    if (input.categoryId) {
      const category = await prisma.category.findFirst({ where: { id: input.categoryId, organizationId: session.company.id } });
      if (!category) return NextResponse.json({ error: "Catégorie introuvable." }, { status: 404 });
      categoryName = category.name;
    }
    const { productId, ...changes } = input;
    const data: Prisma.ProductUncheckedUpdateInput = { ...changes };
    if (input.categoryId === null) data.categoryId = null;
    if (categoryName) data.category = categoryName;
    await prisma.$transaction([
      prisma.product.update({ where: { id: target.id }, data }),
      prisma.auditLog.create({ data: { organizationId: session.company.id, actorUserId: session.user.id, action: input.status === "ARCHIVED" ? "PRODUCT_ARCHIVED" : "PRODUCT_UPDATED", resource: "Product", resourceId: target.id } }),
    ]);
    return NextResponse.json({ updated: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Modification du produit impossible." }, { status: 503 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!originAllowed(request)) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  if (!session.permissions.includes("users.manage")) return NextResponse.json({ error: "Seul l’administrateur peut retirer les données de démonstration." }, { status: 403 });
  let input: { removeDemo?: boolean };
  try { input = await request.json(); } catch { return NextResponse.json({ error: "Demande invalide." }, { status: 400 }); }
  if (input.removeDemo !== true) return NextResponse.json({ error: "Confirmation de suppression manquante." }, { status: 400 });
  try {
    const count = await prisma.$transaction(async (tx) => {
      const products = await tx.product.findMany({ where: { organizationId: session.company.id, isDemo: true, demoBatch: "BOUTIKA-QUINCAILLERIE-DEMO-V1" }, select: { id: true } });
      const ids = products.map((p) => p.id);
      await tx.sale.deleteMany({ where: { organizationId: session.company.id, isDemo: true } });
      await tx.purchase.deleteMany({ where: { organizationId: session.company.id, isDemo: true } });
      await tx.invoice.deleteMany({ where: { organizationId: session.company.id, isDemo: true } });
      await tx.stockMovement.deleteMany({ where: { organizationId: session.company.id, isDemo: true, productId: { in: ids } } });
      const result = await tx.product.deleteMany({ where: { organizationId: session.company.id, id: { in: ids }, isDemo: true } });
      await tx.auditLog.create({ data: { organizationId: session.company.id, actorUserId: session.user.id, action: "DEMO_CATALOG_REMOVED", resource: "Product", metadata: { batch: "BOUTIKA-QUINCAILLERIE-DEMO-V1", count: result.count } } });
      return result.count;
    }, { isolationLevel: "Serializable" });
    return NextResponse.json({ removed: true, count }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Suppression des données de démonstration impossible." }, { status: 503 });
  }
}
