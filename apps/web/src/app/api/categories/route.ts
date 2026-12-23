import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../server/infrastructure/prisma";
import { getAuthenticatedSession } from "../../../../server/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const schema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).optional().default(""),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#6B4A91"),
}).strict();
const updateSchema = schema.partial().extend({ categoryId: z.string().min(1), delete: z.boolean().optional() }).strict();

function originAllowed(request: NextRequest) { return request.headers.get("origin") === new URL(request.url).origin; }

export async function GET() {
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  if (!session.permissions.includes("products.read")) return NextResponse.json({ error: "Permission insuffisante." }, { status: 403 });
  const categories = await prisma.category.findMany({
    where: { organizationId: session.company.id },
    orderBy: { name: "asc" },
    include: { _count: { select: { products: true } } },
  });
  return NextResponse.json({ categories: categories.map(c => ({ id: c.id, name: c.name, description: c.description, color: c.color, productsCount: c._count.products })) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  if (!originAllowed(request)) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  if (!session.permissions.includes("products.write")) return NextResponse.json({ error: "Permission insuffisante." }, { status: 403 });
  let input: z.infer<typeof schema>;
  try { input = schema.parse(await request.json()); } catch { return NextResponse.json({ error: "Catégorie invalide." }, { status: 400 }); }
  try {
    const category = await prisma.category.create({ data: { organizationId: session.company.id, ...input, description: input.description || null } });
    await prisma.auditLog.create({ data: { organizationId: session.company.id, actorUserId: session.user.id, action: "CATEGORY_CREATED", resource: "Category", resourceId: category.id } });
    return NextResponse.json({ created: true, category }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof Error && error.message.includes("Unique constraint")) return NextResponse.json({ error: "Cette catégorie existe déjà." }, { status: 409 });
    return NextResponse.json({ error: "Création de catégorie impossible." }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!originAllowed(request)) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  if (!session.permissions.includes("products.write")) return NextResponse.json({ error: "Permission insuffisante." }, { status: 403 });
  let input: z.infer<typeof updateSchema>;
  try { input = updateSchema.parse(await request.json()); } catch { return NextResponse.json({ error: "Modification invalide." }, { status: 400 }); }
  const category = await prisma.category.findFirst({ where: { id: input.categoryId, organizationId: session.company.id } });
  if (!category) return NextResponse.json({ error: "Catégorie introuvable." }, { status: 404 });
  try {
    if (input.delete) {
      await prisma.$transaction(async tx => {
        await tx.product.updateMany({ where: { categoryId: category.id, organizationId: session.company.id }, data: { categoryId: null, category: "Général" } });
        await tx.category.delete({ where: { id: category.id } });
        await tx.auditLog.create({ data: { organizationId: session.company.id, actorUserId: session.user.id, action: "CATEGORY_DELETED", resource: "Category", resourceId: category.id } });
      });
    } else {
      const changes = { name: input.name, description: input.description, color: input.color };
      await prisma.$transaction(async tx => {
        await tx.category.update({ where: { id: category.id }, data: changes });
        if (changes.name) await tx.product.updateMany({ where: { organizationId: session.company.id, categoryId: category.id }, data: { category: changes.name } });
        await tx.auditLog.create({ data: { organizationId: session.company.id, actorUserId: session.user.id, action: "CATEGORY_UPDATED", resource: "Category", resourceId: category.id } });
      });
    }
    return NextResponse.json({ updated: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof Error && error.message.includes("Unique constraint")) return NextResponse.json({ error: "Cette catégorie existe déjà." }, { status: 409 });
    return NextResponse.json({ error: "Modification de catégorie impossible." }, { status: 503 });
  }
}
