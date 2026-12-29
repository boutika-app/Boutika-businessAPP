import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../server/infrastructure/prisma";
import { getAuthenticatedSession } from "../../../server/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const schema = z.object({
  name: z.string().trim().min(2).max(160),
  contactName: z.string().trim().max(160).optional().default(""),
  phone: z.string().trim().max(40).optional().default(""),
  email: z.string().trim().email().max(160).optional().or(z.literal("")),
  address: z.string().trim().max(500).optional().default(""),
  taxNumber: z.string().trim().max(80).optional().default(""),
  notes: z.string().trim().max(2000).optional().default(""),
}).strict();
const patchSchema = schema.partial().extend({ supplierId: z.string().min(1), isActive: z.boolean().optional() }).strict();
function originAllowed(request: NextRequest) { return request.headers.get("origin") === new URL(request.url).origin; }

export async function GET(request: NextRequest) {
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  if (!session.permissions.includes("purchases.read")) return NextResponse.json({ error: "Permission insuffisante." }, { status: 403 });
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, 80);
  try {
    const suppliers = await prisma.supplier.findMany({
      where: { organizationId: session.company.id, isActive: true, ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { contactName: { contains: q, mode: "insensitive" } }, { phone: { contains: q, mode: "insensitive" } }] } : {}) },
      orderBy: { name: "asc" }, take: 200,
      include: { _count: { select: { purchases: true } } },
    });
    return NextResponse.json({ suppliers: suppliers.map(s => ({ id: s.id, name: s.name, contactName: s.contactName, phone: s.phone, email: s.email, address: s.address, taxNumber: s.taxNumber, notes: s.notes, purchasesCount: s._count.purchases })) }, { headers: { "Cache-Control": "no-store" } });
  } catch { return NextResponse.json({ error: "Liste des fournisseurs indisponible." }, { status: 503 }); }
}

export async function POST(request: NextRequest) {
  if (!originAllowed(request)) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  if (!session.permissions.includes("purchases.write")) return NextResponse.json({ error: "Permission insuffisante." }, { status: 403 });
  let input: z.infer<typeof schema>;
  try { input = schema.parse(await request.json()); } catch { return NextResponse.json({ error: "Informations fournisseur invalides." }, { status: 400 }); }
  try {
    const supplier = await prisma.$transaction(async tx => {
      const created = await tx.supplier.create({ data: { organizationId: session.company.id, ...input, contactName: input.contactName || null, phone: input.phone || null, email: input.email || null, address: input.address || null, taxNumber: input.taxNumber || null, notes: input.notes || null } });
      await tx.auditLog.create({ data: { organizationId: session.company.id, actorUserId: session.user.id, action: "SUPPLIER_CREATED", resource: "Supplier", resourceId: created.id } });
      return created;
    });
    return NextResponse.json({ created: true, supplier: { id: supplier.id, name: supplier.name, phone: supplier.phone } }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof Error && error.message.includes("Unique constraint")) return NextResponse.json({ error: "Un fournisseur avec ce numéro existe déjà." }, { status: 409 });
    return NextResponse.json({ error: "Création du fournisseur impossible." }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!originAllowed(request)) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  if (!session.permissions.includes("purchases.write")) return NextResponse.json({ error: "Permission insuffisante." }, { status: 403 });
  let input: z.infer<typeof patchSchema>;
  try { input = patchSchema.parse(await request.json()); } catch { return NextResponse.json({ error: "Modification fournisseur invalide." }, { status: 400 }); }
  const { supplierId, ...changes } = input;
  const data = { ...changes, ...(changes.contactName !== undefined ? { contactName: changes.contactName || null } : {}), ...(changes.phone !== undefined ? { phone: changes.phone || null } : {}), ...(changes.email !== undefined ? { email: changes.email || null } : {}), ...(changes.address !== undefined ? { address: changes.address || null } : {}), ...(changes.taxNumber !== undefined ? { taxNumber: changes.taxNumber || null } : {}), ...(changes.notes !== undefined ? { notes: changes.notes || null } : {}) };
  try {
    const result = await prisma.supplier.updateMany({ where: { id: supplierId, organizationId: session.company.id }, data });
    if (!result.count) return NextResponse.json({ error: "Fournisseur introuvable." }, { status: 404 });
    await prisma.auditLog.create({ data: { organizationId: session.company.id, actorUserId: session.user.id, action: "SUPPLIER_UPDATED", resource: "Supplier", resourceId: supplierId } });
    return NextResponse.json({ updated: true }, { headers: { "Cache-Control": "no-store" } });
  } catch { return NextResponse.json({ error: "Modification du fournisseur impossible." }, { status: 503 }); }
}
