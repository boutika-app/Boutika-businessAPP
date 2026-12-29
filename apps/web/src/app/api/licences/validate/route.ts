import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../server/infrastructure/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const schema = z.object({ licenseKey: z.string().trim().min(8).max(128), deviceKey: z.string().uuid() }).strict();

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return NextResponse.json({ valid: false, error: "Origine non autorisée." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  let input: z.infer<typeof schema>;
  try { input = schema.parse(await request.json()); }
  catch { return NextResponse.json({ valid: false, error: "Informations de validation invalides." }, { status: 400, headers: { "Cache-Control": "no-store" } }); }
  try {
    const keyHash = createHash("sha256").update(input.licenseKey.toUpperCase()).digest("hex");
    const license = await prisma.license.findUnique({ where: { keyHash }, include: {
      organization: { select: { id: true, name: true } },
      devices: { where: { deviceKey: input.deviceKey, revokedAt: null }, select: { id: true }, take: 1 },
    } });
    if (!license) return NextResponse.json({ valid: false, error: "Licence inconnue." }, { status: 404, headers: { "Cache-Control": "no-store" } });
    if (license.expiresAt && license.expiresAt <= new Date()) {
      if (license.status !== "REVOKED") await prisma.license.updateMany({ where: { id: license.id, status: { not: "REVOKED" } }, data: { status: "EXPIRED" } });
      return NextResponse.json({ valid: false, status: "EXPIRED", error: "Licence expirée." }, { status: 403, headers: { "Cache-Control": "no-store" } });
    }
    if (license.status !== "ACTIVE" || (license.activationDeviceId !== input.deviceKey && license.devices.length === 0)) {
      return NextResponse.json({ valid: false, status: license.status, error: "Licence inactive ou associée à un autre appareil." }, { status: 403, headers: { "Cache-Control": "no-store" } });
    }
    return NextResponse.json({
      valid: true, status: license.status, expiresAt: license.expiresAt?.toISOString() ?? null,
      organization: license.organization ? { id: license.organization.id, name: license.organization.name } : null,
    }, { headers: { "Cache-Control": "no-store", "Pragma": "no-cache" } });
  } catch {
    return NextResponse.json({ valid: false, error: "Impossible de joindre le serveur de licences. La validation en ligne a échoué." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
