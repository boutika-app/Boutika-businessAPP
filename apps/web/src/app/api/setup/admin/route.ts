import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../server/infrastructure/prisma";
import { hashPassword, hashSessionToken } from "../../../../server/auth/password";

export const runtime = "nodejs";
const schema = z.object({
  organizationId: z.string().min(1),
  licenseKey: z.string().trim().min(8).max(128),
  deviceKey: z.string().uuid(),
  fullName: z.string().trim().min(2).max(120),
  username: z.string().trim().min(3).max(40).regex(/^[a-zA-Z0-9._-]+$/),
  password: z.string().min(6).max(200),
}).strict();

const administratorPermissions = [
  ["products.read", "Consulter le catalogue des produits"],
  ["products.write", "Créer et modifier les produits"],
  ["stock.read", "Consulter les stocks"],
  ["stock.write", "Gérer les mouvements de stock"],
  ["sales.read", "Consulter les ventes"],
  ["sales.write", "Enregistrer les ventes et encaissements"],
  ["purchases.read", "Consulter les achats"],
  ["purchases.write", "Gérer les achats"],
  ["invoices.read", "Consulter les factures"],
  ["invoices.write", "Créer et gérer les factures"],
  ["users.manage", "Gérer les utilisateurs et les rôles"],
  ["reports.read", "Consulter les rapports"],
  ["settings.manage", "Gérer les paramètres de l'entreprise"],
  ["infrastructure.manage", "Administrer l'infrastructure"],
] as const;

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  }
  let input: z.infer<typeof schema>;
  try { input = schema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Informations administrateur invalides." }, { status: 400 }); }

  const token = randomBytes(32).toString("base64url");
  try {
    const user = await prisma.$transaction(async tx => {
      const organization = await tx.organization.findUnique({
        where: { id: input.organizationId },
        include: { licenses: true, users: { select: { id: true } } },
      });
      const keyHash = createHash("sha256").update(input.licenseKey.toUpperCase()).digest("hex");
      const activeLicense = organization?.licenses.some(license =>
        license.keyHash === keyHash && license.status === "ACTIVE" && license.activationDeviceId === input.deviceKey && !license.setupCompletedAt && (!license.expiresAt || license.expiresAt > new Date()),
      );
      if (!organization || organization.users.length > 0 || !activeLicense) throw new Error("SETUP_NOT_ALLOWED");

      const role = await tx.role.create({
        data: { organizationId: organization.id, name: "Administrateur", description: "Accès complet à l’entreprise" },
      });
      for (const [key, description] of administratorPermissions) {
        const permission = await tx.permission.upsert({
          where: { key },
          create: { key, description },
          update: { description },
        });
        await tx.rolePermission.create({ data: { roleId: role.id, permissionId: permission.id } });
      }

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
      await tx.session.create({
        data: { userId: created.id, tokenHash: hashSessionToken(token), expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) },
      });
      await tx.device.updateMany({
        where: { licenseId: organization.licenses.find(license => license.keyHash === keyHash)?.id, deviceKey: { not: input.deviceKey }, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      const licenseForDevice = organization.licenses.find(license => license.keyHash === keyHash);
      if (!licenseForDevice) throw new Error("SETUP_NOT_ALLOWED");
      await tx.device.upsert({
        where: { deviceKey: input.deviceKey },
        create: { deviceKey: input.deviceKey, organizationId: organization.id, licenseId: licenseForDevice.id, userId: created.id, label: "Appareil principal", lastSeenAt: new Date() },
        update: { organizationId: organization.id, licenseId: licenseForDevice.id, userId: created.id, label: "Appareil principal", lastSeenAt: new Date(), revokedAt: null },
      });

      const finalized = await tx.license.updateMany({
        where: { organizationId: organization.id, keyHash, status: "ACTIVE", activationDeviceId: input.deviceKey, setupCompletedAt: null, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
        data: { setupCompletedAt: new Date() },
      });
      if (finalized.count !== 1) throw new Error("LICENSE_FINALIZATION_FAILED");

      await tx.auditLog.create({
        data: { organizationId: organization.id, actorUserId: created.id, action: "ADMIN_CREATED", resource: "User", resourceId: created.id },
      });
      return created;
    }, { isolationLevel: "Serializable" });

    const response = NextResponse.json({
      authenticated: true,
      user: { id: user.id, fullName: user.fullName, username: user.username },
      company: { id: user.organization.id, name: user.organization.name, logoUrl: user.organization.logoUrl },
    });
    response.headers.set("Cache-Control", "no-store");
    response.cookies.set("boutika_session", token, {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict",
      path: "/", maxAge: 30 * 24 * 60 * 60,
    });
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "SETUP_NOT_ALLOWED" || message === "LICENSE_FINALIZATION_FAILED") {
      return NextResponse.json({ error: "Configuration déjà terminée ou licence indisponible." }, { status: 409 });
    }
    if (message.includes("Unique constraint")) {
      return NextResponse.json({ error: "Ce nom d’utilisateur est déjà utilisé." }, { status: 409 });
    }
    return NextResponse.json({ error: "Création du compte administrateur impossible." }, { status: 500 });
  }
}
