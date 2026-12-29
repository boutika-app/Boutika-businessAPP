import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../server/infrastructure/prisma";
import { getAuthenticatedSession } from "../../../server/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const schema = z.object({
  name: z.string().trim().min(2).max(160),
  phone: z.string().trim().max(40).optional().default(""),
  email: z.string().trim().email().max(160).optional().or(z.literal("")),
  address: z.string().trim().max(500).optional().default(""),
  taxNumber: z.string().trim().max(80).optional().default(""),
  notes: z.string().trim().max(2000).optional().default(""),
}).strict();
const patchSchema = schema.partial().extend({ customerId: z.string().min(1), isActive: z.boolean().optional() }).strict();
function originAllowed(request: NextRequest) { return request.headers.get("origin") === new URL(request.url).origin; }

export async function GET(request: NextRequest) {
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  if (!session.permissions.includes("sales.read")) return NextResponse.json({ error: "Permission insuffisante." }, { status: 403 });
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, 80);
  try {
    const customers = await prisma.customer.findMany({
      where: { organizationId: session.company.id, isActive: true, ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { phone: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }] } : {}) },
      orderBy: { name: "asc" }, take: 200,
      include: { _count: { select: { sales: true } } },
    });
    return NextResponse.json({ customers: customers.map(c => ({ id: c.id, name: c.name, phone: c.phone, email: c.email, address: c.address, taxNumber: c.taxNumber, notes: c.notes, salesCount: c._count.sales })) }, { headers: { "Cache-Control": "no-store" } });
  } catch { return NextResponse.json({ error: "Liste des clients indisponible." }, { status: 503 }); }
}

export async function POST(request: NextRequest) {
  if (!originAllowed(request)) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  if (!session.permissions.includes("sales.write")) return NextResponse.json({ error: "Permission insuffisante." }, { status: 403 });
  let input: z.infer<typeof schema>;
  try { input = schema.parse(await request.json()); } catch { return NextResponse.json({ error: "Informations client invalides." }, { status: 400 }); }
  try {
    const customer = await prisma.$transaction(async tx => {
      const created = await tx.customer.create({ data: { organizationId: session.company.id, ...input, phone: input.phone || null, email: input.email || null, address: input.address || null, taxNumber: input.taxNumber || null, notes: input.notes || null } });
      await tx.auditLog.create({ data: { organizationId: session.company.id, actorUserId: session.user.id, action: "CUSTOMER_CREATED", resource: "Customer", resourceId: created.id } });
      return created;
    });
    return NextResponse.json({ created: true, customer: { id: customer.id, name: customer.name, phone: customer.phone, email: customer.email } }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof Error && error.message.includes("Unique constraint")) return NextResponse.json({ error: "Un client avec ce numéro existe déjà." }, { status: 409 });
    return NextResponse.json({ error: "Création du client impossible." }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!originAllowed(request)) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  if (!session.permissions.includes("sales.write")) return NextResponse.json({ error: "Permission insuffisante." }, { status: 403 });
  let input: z.infer<typeof patchSchema>;
  try { input = patchSchema.parse(await request.json()); } catch { return NextResponse.json({ error: "Modification client invalide." }, { status: 400 }); }
  const { customerId, ...changes } = input;
  const data = { ...changes, ...(changes.phone !== undefined ? { phone: changes.phone || null } : {}), ...(changes.email !== undefined ? { email: changes.email || null } : {}), ...(changes.address !== undefined ? { address: changes.address || null } : {}), ...(changes.taxNumber !== undefined ? { taxNumber: changes.taxNumber || null } : {}), ...(changes.notes !== undefined ? { notes: changes.notes || null } : {}) };
  try {
    const result = await prisma.customer.updateMany({ where: { id: customerId, organizationId: session.company.id }, data });
    if (!result.count) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
    await prisma.auditLog.create({ data: { organizationId: session.company.id, actorUserId: session.user.id, action: "CUSTOMER_UPDATED", resource: "Customer", resourceId: customerId } });
    return NextResponse.json({ updated: true }, { headers: { "Cache-Control": "no-store" } });
  } catch { return NextResponse.json({ error: "Modification du client impossible." }, { status: 503 }); }
}
