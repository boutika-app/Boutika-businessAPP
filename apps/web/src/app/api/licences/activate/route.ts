import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../server/infrastructure/prisma";
import { resolveLicenseSetupStage } from "../../../../server/licensing/setup-stage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const inputSchema = z.object({
  licenseKey: z.string().trim().min(8).max(128),
  deviceKey: z.string().uuid(),
  mode: z.enum(["new", "existing"]).default("new"),
  termsAccepted: z.literal(true),
  termsVersion: z.literal("1.0"),
}).strict();

function result(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", "Pragma": "no-cache" } });
}

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return result({ error: "Origine de requête non autorisée." }, 403);
  let input: z.infer<typeof inputSchema>;
  try { input = inputSchema.parse(await request.json()); }
  catch { return result({ error: "Données d'activation invalides." }, 400); }

  try {
    const keyHash = createHash("sha256").update(input.licenseKey.toUpperCase()).digest("hex");
    const license = await prisma.license.findUnique({ where: { keyHash } });
    if (!license) return result({ error: "Clé de licence inconnue." }, 404);
    const now = new Date();
    if (license.expiresAt && license.expiresAt <= now) {
      if (license.status !== "REVOKED") await prisma.license.updateMany({ where: { id: license.id, status: { not: "REVOKED" } }, data: { status: "EXPIRED" } });
      return result({ error: "Cette licence a expiré.", valid: false }, 403);
    }
    if (license.status === "SUSPENDED" || license.status === "REVOKED" || license.status === "EXPIRED") {
      return result({ error: license.status === "SUSPENDED" ? "Cette licence est suspendue." : "Cette licence n'est plus valide.", valid: false }, 403);
    }

    const organization = license.organizationId
      ? await prisma.organization.findUnique({ where: { id: license.organizationId }, select: { id: true, name: true, users: { select: { id: true }, take: 1 } } })
      : null;
    const setupStage = resolveLicenseSetupStage({
      companySetupCompletedAt: license.companySetupCompletedAt,
      setupCompletedAt: license.setupCompletedAt,
      hasAdministrator: Boolean(organization && organization.users.length > 0),
    });
    const setupCompleted = setupStage === "COMPLETE";

    // Existing-device linking is only allowed after company and administrator setup is complete.
    if (input.mode === "existing") {
      if (license.status !== "ACTIVE" || !organization || !setupCompleted) {
        return result({ error: "Cette licence n’a pas encore terminé sa configuration. Reprenez la création de l’entreprise et du compte administrateur.", valid: false }, 409);
      }
      const linked = await prisma.$transaction(async tx => {
        const currentLicense = await tx.license.findUnique({ where: { id: license.id }, select: { status: true, organizationId: true, expiresAt: true, maxDevices: true } });
        if (!currentLicense || currentLicense.status !== "ACTIVE" || currentLicense.organizationId !== organization.id || (currentLicense.expiresAt && currentLicense.expiresAt <= new Date())) throw new Error("LICENSE_NOT_ACTIVE");
        const current = await tx.device.findUnique({ where: { deviceKey: input.deviceKey } });
        if (current && current.organizationId !== organization.id) throw new Error("DEVICE_OTHER_COMPANY");
        if (current && current.licenseId === license.id && !current.revokedAt) {
          await tx.device.update({ where: { id: current.id }, data: { lastSeenAt: now, revokedAt: null } });
          return current.id;
        }
        const activeCount = await tx.device.count({ where: { licenseId: license.id, revokedAt: null } });
        if (activeCount >= currentLicense.maxDevices) throw new Error("DEVICE_LIMIT");
        const saved = await tx.device.upsert({
          where: { deviceKey: input.deviceKey },
          create: { deviceKey: input.deviceKey, organizationId: organization.id, licenseId: license.id, label: "Appareil lié", lastSeenAt: now },
          update: { organizationId: organization.id, licenseId: license.id, label: "Appareil lié", lastSeenAt: now, revokedAt: null },
        });
        return saved.id;
      }, { isolationLevel: "Serializable" });
      return result({
        activated: true, valid: true, existingLogin: true, mode: "existing",
        licenseId: license.id, deviceId: linked,
        organizationId: organization.id, organizationName: organization.name,
        expiresAt: license.expiresAt?.toISOString() ?? null,
      });
    }

    // Verification does not consume the license: finalization occurs only after admin creation.
    if (setupCompleted) {
      return result({ error: "Cette licence est déjà utilisée par une entreprise configurée. Choisissez « Relier cet appareil à une licence existante ».", valid: false, setupCompleted: true }, 409);
    }

    if (license.status === "ACTIVE") {
      // An incomplete setup can be resumed on another device without creating another organization.
      const resumed = await prisma.license.updateMany({
        where: { id: license.id, status: "ACTIVE", setupCompletedAt: null },
        data: { activationDeviceId: input.deviceKey, termsAcceptedAt: now, termsVersion: input.termsVersion, termsAcceptedDeviceId: input.deviceKey },
      });
      if (resumed.count !== 1) return result({ error: "La licence vient d'être modifiée. Réessayez la vérification." }, 409);
      return result({
        activated: true, resumed: true, valid: true, mode: "new",
        organizationBound: Boolean(organization), organizationId: organization?.id ?? null,
        setupStage: setupStage === "ADMIN_PENDING" ? "ADMIN_PENDING" : "COMPANY_PENDING",
        expiresAt: license.expiresAt?.toISOString() ?? null,
      });
    }

    if (license.status !== "PENDING") return result({ error: "Cette licence ne peut pas être activée.", valid: false }, 409);
    const activated = await prisma.license.updateMany({
      where: { id: license.id, status: "PENDING", activationDeviceId: null, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
      data: { status: "ACTIVE", activatedAt: now, activationDeviceId: input.deviceKey, termsAcceptedAt: now, termsVersion: input.termsVersion, termsAcceptedDeviceId: input.deviceKey },
    });
    if (activated.count !== 1) return result({ error: "Cette licence vient d'être activée sur un autre appareil. Réessayez." }, 409);
    return result({ activated: true, resumed: false, valid: true, mode: "new", organizationBound: false, organizationId: null, setupStage: "COMPANY_PENDING", expiresAt: license.expiresAt?.toISOString() ?? null });
  } catch (error) {
    if (error instanceof Error && error.message === "LICENSE_NOT_ACTIVE") return result({ error: "La licence a été modifiée ou désactivée. Vérifiez son état en ligne." }, 409);
    if (error instanceof Error && error.message === "DEVICE_LIMIT") return result({ error: "Le nombre maximal d’appareils autorisés par cette licence est atteint." }, 409);
    if (error instanceof Error && error.message === "DEVICE_OTHER_COMPANY") return result({ error: "Cet appareil est déjà associé à une autre entreprise." }, 409);
    console.error("[BOUTIKA_LICENSE_ACTIVATION]", error);
    return result({ error: "Le serveur de licences est indisponible. Aucune activation hors ligne n'est autorisée." }, 503);
  }
}
