import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../server/infrastructure/prisma";
import { getAuthenticatedSession } from "../../../server/auth/session";
import { hasThreeDecimalPlaces, hasTwoDecimalPlaces } from "../../../server/domain/money";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const movementSchema = z.object({
  productId: z.string().min(1),
  type: z.enum(["ADJUSTMENT", "RETURN"]),
  quantity: z.number().finite().refine(value => value !== 0 && Math.abs(value) <= 1_000_000_000).refine(hasThreeDecimalPlaces),
  unitCost: z.number().finite().min(0).max(1_000_000_000).refine(hasTwoDecimalPlaces).optional(),
  note: z.string().trim().max(500).optional().default(""),
}).strict();

export async function GET() {
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  if (!session.permissions.includes("stock.read")) return NextResponse.json({ error: "Permission insuffisante." }, { status: 403 });
  try {
    const movements = await prisma.stockMovement.findMany({
      where: { organizationId: session.company.id },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { product: { select: { id: true, sku: true, name: true, unit: true } } },
    });
    const products = await prisma.product.findMany({
      where: { organizationId: session.company.id, status: "ACTIVE" },
      orderBy: { name: "asc" },
      select: { id: true, sku: true, name: true, unit: true, stockQuantity: true, minimumStock: true, isDemo: true, imageUrl: true, sellingPrice: true, updatedAt: true },
    });
    const response = NextResponse.json({
      products: products.map(p => ({ ...p, stockQuantity: Number(p.stockQuantity), minimumStock: Number(p.minimumStock), sellingPrice: Number(p.sellingPrice), updatedAt: p.updatedAt.toISOString() })),
      movements: movements.map(m => ({ id: m.id, type: m.type, quantity: Number(m.quantity), note: m.note, createdAt: m.createdAt.toISOString(), product: m.product })),
    });
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch {
    return NextResponse.json({ error: "Données de stock indisponibles." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  if (!session.permissions.includes("stock.write")) return NextResponse.json({ error: "Permission insuffisante." }, { status: 403 });
  let input: z.infer<typeof movementSchema>;
  try { input = movementSchema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Mouvement de stock invalide." }, { status: 400 }); }
  if (input.type !== "ADJUSTMENT" && input.quantity < 0) return NextResponse.json({ error: "La quantité doit être positive pour ce mouvement." }, { status: 400 });
  const delta = input.quantity;
  try {
    await prisma.$transaction(async tx => {
      const product = await tx.product.findFirst({ where: { id: input.productId, organizationId: session.company.id, status: "ACTIVE" } });
      if (!product) throw new Error("PRODUCT_NOT_FOUND");
      if (delta < 0) {
        const updated = await tx.product.updateMany({
          where: { id: product.id, organizationId: session.company.id, stockQuantity: { gte: Math.abs(delta) } },
          data: { stockQuantity: { decrement: Math.abs(delta) } },
        });
        if (updated.count !== 1) throw new Error("INSUFFICIENT_STOCK");
      } else {
        await tx.product.update({ where: { id: product.id }, data: { stockQuantity: { increment: delta } } });
      }
      await tx.stockMovement.create({
        data: { organizationId: session.company.id, productId: product.id, type: input.type, isDemo: product.isDemo, quantity: delta, unitCost: input.unitCost, note: input.note || null },
      });
      await tx.auditLog.create({
        data: { organizationId: session.company.id, actorUserId: session.user.id, action: "STOCK_MOVEMENT_CREATED", resource: "Product", resourceId: product.id, metadata: { type: input.type, quantity: delta } },
      });
    });
    return NextResponse.json({ recorded: true }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof Error && error.message === "PRODUCT_NOT_FOUND") return NextResponse.json({ error: "Produit introuvable." }, { status: 404 });
    if (error instanceof Error && error.message === "INSUFFICIENT_STOCK") return NextResponse.json({ error: "Stock insuffisant pour cette sortie." }, { status: 409 });
    return NextResponse.json({ error: "Enregistrement du mouvement impossible." }, { status: 503 });
  }
}
