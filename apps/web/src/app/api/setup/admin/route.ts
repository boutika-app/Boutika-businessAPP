import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../server/infrastructure/prisma";
import { hashPassword } from "../../../../server/auth/password";

export const runtime = "nodejs";
export const maxDuration = 30;
const schema = z.object({
  organizationId: z.string().min(1),
  licenseKey: z.string().trim().min(8).max(128),
  deviceKey: z.string().uuid(),
  fullName: z.string().trim().min(2).max(120),
  username: z.string().trim().min(3).max(40).regex(/^[a-zA-Z0-9._-]+$/),
  password: z.string().min(6).max(200),
}).strict();

const administratorPermissions = [
  ["products.read", "Consulter le catalogue des produits"], ["products.write", "Créer et modifier les produits"],
  ["stock.read", "Consulter les stocks"], ["stock.write", "Gérer les mouvements de stock"],
  ["sales.read", "Consulter les ventes"], ["sales.write", "Enregistrer les ventes et encaissements"],
  ["purchases.read", "Consulter les achats"], ["purchases.write", "Gérer les achats"],
  ["requisitions.read", "Consulter les demandes de réquisition"], ["requisitions.write", "Créer, recevoir et annuler les réquisitions"],
  ["requisitions.approve", "Approuver ou refuser les réquisitions"], ["invoices.read", "Consulter les factures"],
  ["invoices.write", "Créer et gérer les factures"], ["users.manage", "Gérer les utilisateurs et les rôles"],
  ["reports.read", "Consulter les rapports"], ["accounting.write", "Saisir les écritures comptables et régularisations"],
  ["cash.read", "Consulter la caisse et ses clôtures"], ["cash.write", "Ouvrir, clôturer et enregistrer les opérations de caisse"],
  ["settings.manage", "Gérer les paramètres de l'entreprise"], ["infrastructure.manage", "Administrer l'infrastructure"],
] as const;

function isUniqueViolation(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: string }).code === "P2002";
}

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  }
  let input: z.infer<typeof schema>;
  try { input = schema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Informations administrateur invalides. Vérifiez le nom, l’identifiant et le mot de passe (6 caractères minimum)." }, { status: 400 }); }

  try {
    const usernameExists = await prisma.user.findFirst({
      where: { username: { equals: input.username, mode: "insensitive" } },
      select: { id: true },
    });
    if (usernameExists) return NextResponse.json({ error: "Ce nom d’utilisateur est déjà utilisé. Choisissez un autre identifiant." }, { status: 409 });

    const user = await prisma.$transaction(async tx => {
      const organization = await tx.organization.findUnique({
        where: { id: input.organizationId },
        include: { licenses: true, users: { select: { id: true } } },
      });
      const keyHash = createHash("sha256").update(input.licenseKey.toUpperCase()).digest("hex");
      const licenseForDevice = organization?.licenses.find(license => license.keyHash === keyHash);
      const validSetupLicense = Boolean(
        licenseForDevice &&
        licenseForDevice.status === "ACTIVE" &&
        licenseForDevice.activationDeviceId === input.deviceKey &&
        licenseForDevice.companySetupCompletedAt &&
        !licenseForDevice.setupCompletedAt &&
        (!licenseForDevice.expiresAt || licenseForDevice.expiresAt > new Date())
      );
      if (!organization || organization.users.length > 0 || !validSetupLicense || !licenseForDevice) throw new Error("SETUP_NOT_ALLOWED");

      const role = await tx.role.create({
        data: { organizationId: organization.id, name: "Administrateur", description: "Accès complet à l’entreprise" },
      });
      // Keep permission provisioning set-based: sequential upserts inside an interactive
      // transaction can exceed Prisma's default 5-second transaction timeout on Neon.
      await tx.permission.createMany({
        data: administratorPermissions.map(([key, description]) => ({ key, description })),
        skipDuplicates: true,
      });
      const permissions = await tx.permission.findMany({
        where: { key: { in: administratorPermissions.map(([key]) => key) } },
        select: { id: true },
      });
      if (permissions.length !== administratorPermissions.length) {
        throw new Error("ADMIN_PERMISSIONS_INCOMPLETE");
      }
      await tx.rolePermission.createMany({
        data: permissions.map(permission => ({ roleId: role.id, permissionId: permission.id })),
        skipDuplicates: true,
      });

      const created = await tx.user.create({
        data: {
          organizationId: organization.id,
          fullName: input.fullName,
          username: input.username,
          passwordHash: hashPassword(input.password),
          status: "ACTIVE",
          roles: { create: { roleId: role.id } },
        },
        include: { organization: true },
      });

      await tx.device.updateMany({
        where: { licenseId: licenseForDevice.id, deviceKey: { not: input.deviceKey }, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.device.upsert({
        where: { deviceKey: input.deviceKey },
        create: { deviceKey: input.deviceKey, organizationId: organization.id, licenseId: licenseForDevice.id, userId: created.id, label: "Appareil principal", lastSeenAt: new Date() },
        update: { organizationId: organization.id, licenseId: licenseForDevice.id, userId: created.id, label: "Appareil principal", lastSeenAt: new Date(), revokedAt: null },
      });

      const finalized = await tx.license.updateMany({
        where: { id: licenseForDevice.id, organizationId: organization.id, keyHash, status: "ACTIVE", activationDeviceId: input.deviceKey, setupCompletedAt: null, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
        data: { setupCompletedAt: new Date() },
      });
      if (finalized.count !== 1) throw new Error("LICENSE_FINALIZATION_FAILED");

      await tx.auditLog.create({
        data: { organizationId: organization.id, actorUserId: created.id, action: "ADMIN_CREATED", resource: "User", resourceId: created.id },
      });
      return created;
    }, { isolationLevel: "Serializable", maxWait: 10_000, timeout: 30_000 });

    return NextResponse.json({
      created: true,
      user: { id: user.id, fullName: user.fullName, username: user.username },
      company: { id: user.organization.id, name: user.organization.name, logoUrl: user.organization.logoUrl },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "SETUP_NOT_ALLOWED" || message === "LICENSE_FINALIZATION_FAILED") {
      return NextResponse.json({ error: "Configuration déjà terminée ou licence indisponible. Revenez à l’étape Licence pour vérifier son état." }, { status: 409 });
    }
    if (message === "ADMIN_PERMISSIONS_INCOMPLETE") {
      return NextResponse.json({ error: "Les autorisations du compte administrateur n’ont pas pu être initialisées. Réessayez." }, { status: 500 });
    }
    if (isUniqueViolation(error)) {
      return NextResponse.json({ error: "Un identifiant administrateur ou un rôle existe déjà. Choisissez un autre nom d’utilisateur puis réessayez." }, { status: 409 });
    }
    const prismaCode = typeof error === "object" && error !== null && "code" in error ? String((error as { code?: unknown }).code ?? "") : "";
    console.error("[BOUTIKA_ADMIN_SETUP] Finalisation failed", {
      name: error instanceof Error ? error.name : "UnknownError",
      message,
      prismaCode,
      meta: typeof error === "object" && error !== null && "meta" in error ? (error as { meta?: unknown }).meta : undefined,
    });
    return NextResponse.json({ error: "La création du compte administrateur a échoué pendant la finalisation. Vérifiez votre connexion puis réessayez. Si le problème persiste, contactez l’assistance avec le code ADMIN_SETUP_FAILED." }, { status: 500 });
  }
}
