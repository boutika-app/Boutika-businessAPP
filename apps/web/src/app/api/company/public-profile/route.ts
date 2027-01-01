import { NextResponse } from "next/server";
import { prisma } from "../../../../server/infrastructure/prisma";
import { getAuthenticatedSession } from "../../../../server/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  const company = await prisma.organization.findUnique({
    where: { id: session.company.id },
    select: { name: true, sector: true, phone: true, email: true, address: true, rccm: true, nationalId: true, taxNumber: true, logoUrl: true, stampUrl: true, currency: true },
  });
  if (!company) return NextResponse.json({ error: "Entreprise introuvable." }, { status: 404 });
  return NextResponse.json({ company }, { headers: { "Cache-Control": "no-store" } });
}
