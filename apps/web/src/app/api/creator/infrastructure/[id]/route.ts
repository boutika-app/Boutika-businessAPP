import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../../server/infrastructure/prisma";
import { getCreatorEmail, recordCreatorAudit } from "../../../../../server/auth/creator-admin";

export const runtime = "nodejs";
const schema = z.object({
  displayName: z.string().trim().min(2).max(100).optional(),
  endpointUrl: z.union([z.string().url().max(500), z.literal("")]).optional(),
  credentialRef: z.union([z.string().trim().max(120), z.literal("")]).optional(),
  isDefault: z.boolean().optional(),
}).strict().refine(value => Object.keys(value).length > 0);

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  const email = await getCreatorEmail(request);
  if (!email) return NextResponse.json({ error: "Session créateur expirée." }, { status: 401 });
  let input: z.infer<typeof schema>;
  try { input = schema.parse(await request.json()); } catch { return NextResponse.json({ error: "Modification invalide." }, { status: 400 }); }
  try {
    const { id } = await params;
    const current = await prisma.infrastructureConfig.findUnique({ where: { id } });
    if (!current) return NextResponse.json({ error: "Configuration introuvable." }, { status: 404 });
    const updated = await prisma.$transaction(async tx => {
      if (input.isDefault) await tx.infrastructureConfig.updateMany({ where: { kind: current.kind, id: { not: id } }, data: { isDefault: false } });
      return tx.infrastructureConfig.update({ where: { id }, data: {
        ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
        ...(input.endpointUrl !== undefined ? { endpointUrl: input.endpointUrl || null } : {}),
        ...(input.credentialRef !== undefined ? { credentialRef: input.credentialRef || null } : {}),
        ...(input.isDefault !== undefined ? { isDefault: input.isDefault } : {}),
      } });
    });
    await recordCreatorAudit(request, email, "INFRASTRUCTURE_CONFIG_UPDATED", "InfrastructureConfig", id, { kind: updated.kind, isDefault: updated.isDefault });
    return NextResponse.json({ updated: true, config: updated }, { headers: { "Cache-Control": "no-store" } });
  } catch { return NextResponse.json({ error: "Modification de configuration impossible." }, { status: 503 }); }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  const email = await getCreatorEmail(request);
  if (!email) return NextResponse.json({ error: "Session créateur expirée." }, { status: 401 });
  try {
    const { id } = await params;
    const current = await prisma.infrastructureConfig.findUnique({ where: { id } });
    if (!current) return NextResponse.json({ error: "Configuration introuvable." }, { status: 404 });
    if (current.isDefault) return NextResponse.json({ error: "Retirez d’abord cette configuration par défaut avant de la supprimer." }, { status: 409 });
    await prisma.infrastructureConfig.delete({ where: { id } });
    await recordCreatorAudit(request, email, "INFRASTRUCTURE_CONFIG_DELETED", "InfrastructureConfig", id, { provider: current.provider, kind: current.kind, displayName: current.displayName });
    return NextResponse.json({ deleted: true });
  } catch { return NextResponse.json({ error: "Suppression de configuration impossible." }, { status: 503 }); }
}
