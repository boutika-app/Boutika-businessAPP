import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../server/infrastructure/prisma";
import { getAuthenticatedSession } from "../../../../server/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const schema = z.object({
  name: z.string().trim().min(2).max(120),
  sector: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(5).max(40),
  email: z.string().trim().email().max(160).or(z.literal("")).optional().default(""),
  address: z.string().trim().min(2).max(180),
  rccm: z.string().trim().max(80).optional().default(""),
  nationalId: z.string().trim().max(80).optional().default(""),
  taxNumber: z.string().trim().max(80).optional().default(""),
  currency: z.enum(["CDF","USD","EUR"]).default("CDF"),
  logoUrl: z.string().max(2_800_000).nullable().optional(),
  stampUrl: z.string().max(2_800_000).nullable().optional(),
}).strict();

export async function GET() {
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  if (!session.permissions.includes("settings.manage")) return NextResponse.json({ error: "Permission insuffisante." }, { status: 403 });
  const company = await prisma.organization.findUnique({
    where: { id: session.company.id },
    select: { id: true, name: true, sector: true, phone: true, email: true, address: true, rccm: true, nationalId: true, taxNumber: true, currency: true, logoUrl: true, stampUrl: true },
  });
  if (!company) return NextResponse.json({ error: "Entreprise introuvable." }, { status: 404 });
  return NextResponse.json({ company }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  if (!session.permissions.includes("settings.manage")) return NextResponse.json({ error: "Permission insuffisante." }, { status: 403 });
  let input: z.infer<typeof schema>;
  try { input = schema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Paramètres d’entreprise invalides." }, { status: 400 }); }
  if ([input.logoUrl, input.stampUrl].some(value => value && !/^data:image\/(png|jpeg|webp);base64,/.test(value))) return NextResponse.json({ error: "Le logo et le sceau doivent être des fichiers PNG, JPG ou WEBP." }, { status: 400 });
  try {
    const company = await prisma.$transaction(async tx => {
      const updated = await tx.organization.update({
        where: { id: session.company.id },
        data: { name: input.name, sector: input.sector, phone: input.phone, email: input.email || null, address: input.address, rccm: input.rccm || null, nationalId: input.nationalId || null, taxNumber: input.taxNumber || null, currency: input.currency, ...(input.logoUrl !== undefined ? { logoUrl: input.logoUrl } : {}), ...(input.stampUrl !== undefined ? { stampUrl: input.stampUrl } : {}) },
        select: { id: true, name: true, sector: true, phone: true, email: true, address: true, currency: true, logoUrl: true, stampUrl: true },
      });
      await tx.auditLog.create({ data: { organizationId: session.company.id, actorUserId: session.user.id, action: "COMPANY_SETTINGS_UPDATED", resource: "Organization", resourceId: session.company.id } });
      return updated;
    });
    return NextResponse.json({ updated: true, company }, { headers: { "Cache-Control": "no-store" } });
  } catch { return NextResponse.json({ error: "Mise à jour de l’entreprise impossible." }, { status: 503 }); }
}
