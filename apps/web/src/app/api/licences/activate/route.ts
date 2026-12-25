import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../server/infrastructure/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const inputSchema = z.object({ licenseKey: z.string().trim().min(8).max(128), deviceKey: z.string().uuid(), termsAccepted: z.literal(true), termsVersion: z.literal("1.0") }).strict();

function result(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", "Pragma": "no-cache" } });
}

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return result({ error: "Origine de requête non autorisée." }, 403);
  }
  let input: z.infer<typeof inputSchema>;
  try { input = inputSchema.parse(await request.json()); }
  catch { return result({ error: "Données d'activation invalides." }, 400); }

  try {
    const keyHash = createHash("sha256").update(input.licenseKey.toUpperCase()).digest("hex");
    const license = await prisma.license.findUnique({ where: { keyHash } });
    if (!license) return result({ error: "Clé de licence inconnue." }, 404);
    const now = new Date();
    if (license.expiresAt && license.expiresAt <= now) {
      if (license.status !== "EXPIRED") await prisma.license.updateMany({ where: { id: license.id, status: { not: "REVOKED" } }, data: { status: "EXPIRED" } });
      return result({ error: "Cette licence a expiré.", valid: false }, 403);
    }
    if (license.status === "SUSPENDED" || license.status === "REVOKED" || license.status === "EXPIRED") {
      return result({ error: license.status === "SUSPENDED" ? "Cette licence est suspendue." : "Cette licence n'est plus valide.", valid: false }, 403);
    }
    if (license.status === "ACTIVE") {
      if (license.activationDeviceId !== input.deviceKey) return result({ error: "Cette licence est déjà activée sur un autre appareil.", valid: false }, 409);
      if (license.termsVersion !== input.termsVersion || !license.termsAcceptedAt) await prisma.license.update({ where: { id: license.id }, data: { termsAcceptedAt: now, termsVersion: input.termsVersion, termsAcceptedDeviceId: input.deviceKey } });
      const linkedCompany = license.organizationId ? await prisma.organization.findUnique({ where: { id: license.organizationId }, select: { id: true, users: { select: { id: true }, take: 1 } } }) : null;
      return result({ activated: true, resumed: true, valid: true, expiresAt: license.expiresAt?.toISOString() ?? null, organizationBound: Boolean(license.organizationId), organizationId: license.organizationId, setupPending: Boolean(linkedCompany && linkedCompany.users.length === 0) });
    }
    const activated = await prisma.license.updateMany({
      where: { id: license.id, status: "PENDING", activationDeviceId: null, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
      data: { status: "ACTIVE", activatedAt: now, activationDeviceId: input.deviceKey, termsAcceptedAt: now, termsVersion: input.termsVersion, termsAcceptedDeviceId: input.deviceKey },
    });
    if (activated.count !== 1) {
      const current = await prisma.license.findUnique({ where: { id: license.id } });
      if (current?.status === "ACTIVE" && current.activationDeviceId === input.deviceKey) {
        const linkedCompany = current.organizationId ? await prisma.organization.findUnique({ where: { id: current.organizationId }, select: { id: true, users: { select: { id: true }, take: 1 } } }) : null;
        return result({ activated: true, resumed: true, valid: true, expiresAt: current.expiresAt?.toISOString() ?? null, organizationBound: Boolean(current.organizationId), organizationId: current.organizationId, setupPending: Boolean(linkedCompany && linkedCompany.users.length === 0) });
      }
      return result({ error: "Cette licence ne peut plus être activée. Vérifiez son statut auprès du Créateur.", valid: false }, 409);
    }
    const linkedCompany = license.organizationId ? await prisma.organization.findUnique({ where: { id: license.organizationId }, select: { id: true, users: { select: { id: true }, take: 1 } } }) : null;
    return result({ activated: true, resumed: false, valid: true, expiresAt: license.expiresAt?.toISOString() ?? null, organizationBound: Boolean(license.organizationId), organizationId: license.organizationId, setupPending: Boolean(linkedCompany && linkedCompany.users.length === 0) });
  } catch {
    return result({ error: "Le serveur de licences est indisponible. Aucune activation hors ligne n'est autorisée." }, 503);
  }
}
