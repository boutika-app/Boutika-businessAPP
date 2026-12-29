import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../server/infrastructure/prisma";
import { getCreatorEmail, recordCreatorAudit } from "../../../../server/auth/creator-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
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

export async function GET(request: NextRequest) {
  if (!(await getCreatorEmail(request))) return NextResponse.json({ error: "Session créateur expirée." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  try {
    const companies = await prisma.organization.findMany({
      orderBy: { createdAt: "desc" },
      take: 500,
      include: { _count: { select: { licenses: true } } },
    });
    return NextResponse.json({ companies }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Impossible de charger les entreprises." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  const email = await getCreatorEmail(request);
  if (!email) return NextResponse.json({ error: "Session créateur expirée." }, { status: 401 });
  let input: z.infer<typeof companySchema>;
  try { input = companySchema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Vérifiez les informations de l’entreprise." }, { status: 400 }); }
  try {
    const company = await prisma.organization.create({ data: {
      name: input.name,
      sector: input.sector || null,
      phone: input.phone || null,
      address: input.address || null,
      rccm: input.rccm || null,
      nationalId: input.nationalId || null,
      taxNumber: input.taxNumber || null,
      email: input.email || null,
      currency: input.currency,
    }, include: { _count: { select: { licenses: true } } } });
    await recordCreatorAudit(request, email, "COMPANY_CREATED", "Organization", company.id, { companyName: company.name });
    return NextResponse.json({ created: true, company }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Création de l’entreprise impossible." }, { status: 503 });
  }
}
