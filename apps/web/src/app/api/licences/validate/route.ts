import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../server/infrastructure/prisma";
import { getAuthenticatedSession } from "../../../../server/auth/session";
import { offlineLeaseDeadline } from "../../../../server/licensing/offline-lease";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const schema = z.object({
  licenseKey: z.string().trim().min(8).max(128).optional(),
  licenseId: z.string().min(1).optional(),
  deviceKey: z.string().uuid(),
}).strict().refine(value => Boolean(value.licenseKey || value.licenseId));

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json({ valid: false, error: "Origine non autorisée." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  }
  let input: z.infer<typeof schema>;
  try { input = schema.parse(await request.json()); }
  catch { return NextResponse.json({ valid: false, error: "Informations de validation invalides." }, { status: 400, headers: { "Cache-Control": "no-store" } }); }

  try {
    const session = input.licenseId ? await getAuthenticatedSession() : null;
    if (input.licenseId && !session) {
      return NextResponse.json({ valid: false, error: "Authentification requise pour vérifier cette licence." }, { status: 401, headers: { "Cache-Control": "no-store" } });
    }
    const where = input.licenseId
      ? { id: input.licenseId, organizationId: session!.company.id }
      : { keyHash: createHash("sha256").update(input.licenseKey!.toUpperCase()).digest("hex") };
    const license = await prisma.license.findFirst({
      where,
      include: {
        organization: { select: { id: true, name: true } },
        devices: { where: { deviceKey: input.deviceKey, revokedAt: null }, select: { id: true }, take: 1 },
      },
    });
    if (!license) return NextResponse.json({ valid: false, error: "Licence inconnue ou non associée à cette entreprise." }, { status: 404, headers: { "Cache-Control": "no-store" } });
    if (license.expiresAt && license.expiresAt <= new Date()) {
      if (license.status !== "REVOKED") await prisma.license.updateMany({ where: { id: license.id, status: { not: "REVOKED" } }, data: { status: "EXPIRED" } });
      return NextResponse.json({ valid: false, status: "EXPIRED", error: "Licence expirée." }, { status: 403, headers: { "Cache-Control": "no-store" } });
    }
    if (license.status !== "ACTIVE" || (license.activationDeviceId !== input.deviceKey && license.devices.length === 0)) {
      return NextResponse.json({ valid: false, status: license.status, error: "Licence inactive ou appareil non autorisé." }, { status: 403, headers: { "Cache-Control": "no-store" } });
    }
    const validatedAt = new Date();
    const offlineUntil = offlineLeaseDeadline(validatedAt, license.expiresAt, Number(process.env.BOUTIKA_OFFLINE_GRACE_HOURS || 72));
    return NextResponse.json({
      valid: true,
      status: license.status,
      licenseId: license.id,
      validatedAt: validatedAt.toISOString(),
      offlineUntil: offlineUntil.toISOString(),
      expiresAt: license.expiresAt?.toISOString() ?? null,
      organization: license.organization ? { id: license.organization.id, name: license.organization.name } : null,
    }, { headers: { "Cache-Control": "no-store", "Pragma": "no-cache" } });
  } catch {
    return NextResponse.json({ valid: false, error: "Impossible de joindre le serveur de licences. La validation en ligne a échoué." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
