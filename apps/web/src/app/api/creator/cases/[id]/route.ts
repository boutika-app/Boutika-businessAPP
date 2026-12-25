import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../../../server/infrastructure/prisma";
import { getCreatorEmail, recordCreatorAudit } from "../../../../../../server/auth/creator-admin";

export const runtime = "nodejs";
const schema = z.object({
  status: z.enum(["OPEN", "IN_PROGRESS", "WAITING_CUSTOMER", "RESOLVED", "CLOSED"]).optional(),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).optional(),
  resolution: z.string().trim().max(5000).nullable().optional(),
}).strict().refine(value => Object.keys(value).length > 0);

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  const email = await getCreatorEmail(request);
  if (!email) return NextResponse.json({ error: "Session créateur expirée." }, { status: 401 });
  let input: z.infer<typeof schema>;
  try { input = schema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Modification invalide." }, { status: 400 }); }
  try {
    const { id } = await params;
    const current = await prisma.creatorCase.findUnique({ where: { id } });
    if (!current) return NextResponse.json({ error: "Réclamation introuvable." }, { status: 404 });
    const closed = input.status === "RESOLVED" || input.status === "CLOSED";
    const updated = await prisma.creatorCase.update({ where: { id }, data: {
      ...(input.status ? { status: input.status } : {}),
      ...(input.priority ? { priority: input.priority } : {}),
      ...(input.resolution !== undefined ? { resolution: input.resolution } : {}),
      updatedBy: email,
      ...(closed ? { closedAt: new Date() } : input.status ? { closedAt: null } : {}),
    } });
    await recordCreatorAudit(request, email, "CASE_UPDATED", "CreatorCase", id, { status: updated.status, priority: updated.priority });
    return NextResponse.json({ updated: true, case: updated }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Mise à jour de la réclamation impossible." }, { status: 503 });
  }
}
