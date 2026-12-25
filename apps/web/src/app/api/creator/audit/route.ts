import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../../server/infrastructure/prisma";
import { getCreatorEmail } from "../../../../../server/auth/creator-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!(await getCreatorEmail(request))) return NextResponse.json({ error: "Session créateur expirée." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  try {
    const url = new URL(request.url);
    const resource = url.searchParams.get("resource");
    const logs = await prisma.creatorAuditLog.findMany({
      where: resource ? { resource } : {},
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return NextResponse.json({ logs }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Historique indisponible." }, { status: 503 });
  }
}
