import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../../server/infrastructure/prisma";
import { getCreatorEmail, recordCreatorAudit } from "../../../../../server/auth/creator-admin";

export const runtime = "nodejs";
const companySchema = z.object({
  name: z.string().trim().min(2).max(140),
  sector: z.string().trim().max(80).optional().default(""),
  phone: z.string().trim().max(40).optional().default(""),
  address: z.string().trim().max(180).optional().default(""),
  rccm: z.string().trim().max(80).optional().default(""),
  nationalId: z.string().trim().max(80).optional().default(""),
  taxNumber: z.string().trim().max(80).optional().default(""),
  email: z.union([z.string().trim().email().max(254), z.literal("")]).optional().default(""),
  currency: z.enum(["CDF", "USD"]).default("CDF"),
}).strict();

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  const actor = await getCreatorEmail(request);
  if (!actor) return NextResponse.json({ error: "Session créateur expirée." }, { status: 401 });
  let input: z.infer<typeof companySchema>;
  try { input = companySchema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Vérifiez les informations de l’entreprise." }, { status: 400 }); }
  try {
    const { id } = await params;
    const company = await prisma.$transaction(async tx => {
      const current = await tx.organization.findUnique({ where: { id } });
      if (!current) return null;
      const updated = await tx.organization.update({ where: { id }, data: {
        name: input.name,
        sector: input.sector || null,
        phone: input.phone || null,
        address: input.address || null,
        rccm: input.rccm || null,
        nationalId: input.nationalId || null,
        taxNumber: input.taxNumber || null,
        email: input.email || null,
        currency: input.currency,
      } });
      await tx.license.updateMany({
        where: { organizationId: id },
        data: {
          companyName: input.name,
          companyPhone: input.phone || null,
          companyAddress: input.address || null,
          companyEmail: input.email || null,
        },
      });
      return updated;
    });
    if (!company) return NextResponse.json({ error: "Entreprise introuvable." }, { status: 404 });
    await recordCreatorAudit(request, actor, "COMPANY_UPDATED", "Organization", id, { companyName: company.name });
    return NextResponse.json({ updated: true, company }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Mise à jour de l’entreprise impossible." }, { status: 503 });
  }
}
