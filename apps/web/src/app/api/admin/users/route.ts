import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../server/infrastructure/prisma";
import { getAuthenticatedSession } from "../../../../server/auth/session";
import { hashPassword } from "../../../../server/auth/password";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  username: z.string().trim().min(3).max(40).regex(/^[a-zA-Z0-9._-]+$/),
  password: z.string().min(10).max(200),
}).strict();
const updateSchema = z.object({
  userId: z.string().min(1),
  status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
  newPassword: z.string().min(10).max(200).optional(),
}).strict().refine(data => data.status !== undefined || data.newPassword !== undefined);

const standardPermissions = [
  ["products.read", "Consulter le catalogue des produits"],
  ["stock.read", "Consulter les stocks"],
  ["sales.read", "Consulter les ventes"],
  ["purchases.read", "Consulter les achats"],
  ["invoices.read", "Consulter les factures"],
  ["reports.read", "Consulter les rapports"],
] as const;

async function administrator(request: NextRequest) {
  const session = await getAuthenticatedSession();
  if (!session) return { session: null, response: NextResponse.json({ error: "Authentification requise." }, { status: 401 }) };
  if (!session.permissions.includes("users.manage")) {
    return { session: null, response: NextResponse.json({ error: "Permission insuffisante." }, { status: 403 }) };
  }
  return { session, response: null };
}

export async function GET(request: NextRequest) {
  const auth = await administrator(request);
  if (!auth.session) return auth.response!;
  try {
    const users = await prisma.user.findMany({
      where: { organizationId: auth.session.company.id },
      orderBy: { createdAt: "asc" },
      select: {
        id: true, fullName: true, username: true, status: true, createdAt: true,
        roles: { select: { role: { select: { name: true } } } },
      },
    });
    const response = NextResponse.json({
      users: users.map(user => ({
        id: user.id, fullName: user.fullName, username: user.username, status: user.status,
        createdAt: user.createdAt.toISOString(), roles: user.roles.map(item => item.role.name),
      })),
    });
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch {
    return NextResponse.json({ error: "Lecture des comptes impossible." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  }
  const auth = await administrator(request);
  if (!auth.session) return auth.response!;
  let input: z.infer<typeof createSchema>;
  try { input = createSchema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Informations du compte invalides." }, { status: 400 }); }

  try {
    const created = await prisma.$transaction(async tx => {
      const role = await tx.role.upsert({
        where: { organizationId_name: { organizationId: auth.session!.company.id, name: "Utilisateur" } },
        create: { organizationId: auth.session!.company.id, name: "Utilisateur", description: "Accès opérationnel standard" },
        update: {},
      });
      for (const [key, description] of standardPermissions) {
        const permission = await tx.permission.upsert({ where: { key }, create: { key, description }, update: { description } });
        await tx.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
          create: { roleId: role.id, permissionId: permission.id },
          update: {},
        });
      }
      const user = await tx.user.create({
        data: {
          organizationId: auth.session!.company.id,
          fullName: input.fullName,
          username: input.username,
          passwordHash: hashPassword(input.password),
          status: "ACTIVE",
          roles: { create: { roleId: role.id } },
        },
        select: { id: true, fullName: true, username: true, status: true },
      });
      await tx.auditLog.create({
        data: { organizationId: auth.session!.company.id, actorUserId: auth.session!.user.id, action: "USER_CREATED", resource: "User", resourceId: user.id },
      });
      return user;
    });
    return NextResponse.json({ created: true, user: { ...created, roles: ["Utilisateur"] } }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof Error && error.message.includes("Unique constraint")) {
      return NextResponse.json({ error: "Ce nom d’utilisateur est déjà utilisé." }, { status: 409 });
    }
    return NextResponse.json({ error: "Création du compte impossible." }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  }
  const auth = await administrator(request);
  if (!auth.session) return auth.response!;
  let input: z.infer<typeof updateSchema>;
  try { input = updateSchema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Modification de compte invalide." }, { status: 400 }); }

  try {
    const target = await prisma.user.findFirst({
      where: { id: input.userId, organizationId: auth.session.company.id },
      include: { roles: { include: { role: true } } },
    });
    if (!target) return NextResponse.json({ error: "Compte introuvable dans cette entreprise." }, { status: 404 });
    if (target.id === auth.session.user.id && input.status === "SUSPENDED") {
      return NextResponse.json({ error: "Vous ne pouvez pas suspendre votre propre compte." }, { status: 409 });
    }
    if (input.status === "SUSPENDED" && target.roles.some(item => item.role.name === "Administrateur")) {
      const activeAdmins = await prisma.user.count({
        where: { organizationId: auth.session.company.id, status: "ACTIVE", roles: { some: { role: { name: "Administrateur" } } } },
      });
      if (activeAdmins <= 1) return NextResponse.json({ error: "Impossible de suspendre le dernier administrateur actif." }, { status: 409 });
    }

    await prisma.$transaction(async tx => {
      const data: { status?: "ACTIVE" | "SUSPENDED"; passwordHash?: string } = {};
      if (input.status) data.status = input.status;
      if (input.newPassword) data.passwordHash = hashPassword(input.newPassword);
      await tx.user.update({ where: { id: target.id }, data });
      if (input.status === "SUSPENDED" || input.newPassword) {
        await tx.session.deleteMany({ where: { userId: target.id } });
      }
      await tx.auditLog.create({
        data: {
          organizationId: auth.session!.company.id,
          actorUserId: auth.session!.user.id,
          action: input.status === "SUSPENDED" ? "USER_SUSPENDED" : input.status === "ACTIVE" ? "USER_REACTIVATED" : "USER_PASSWORD_RESET",
          resource: "User", resourceId: target.id,
        },
      });
    });
    return NextResponse.json({ updated: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Modification du compte impossible." }, { status: 503 });
  }
}
