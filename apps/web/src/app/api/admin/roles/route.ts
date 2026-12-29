import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../server/infrastructure/prisma";
import { getAuthenticatedSession } from "../../../../server/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const permissionDescriptions: Record<string,string> = {
  "products.read":"Consulter les produits et catégories","products.write":"Créer et modifier les produits",
  "stock.read":"Consulter les stocks","stock.write":"Enregistrer les mouvements de stock",
  "sales.read":"Consulter les ventes","sales.write":"Enregistrer les ventes",
  "purchases.read":"Consulter les achats","purchases.write":"Gérer les achats",
  "requisitions.read":"Consulter les demandes de réquisition","requisitions.write":"Créer, recevoir et annuler les réquisitions","requisitions.approve":"Approuver ou refuser les réquisitions",
  "invoices.read":"Consulter les factures","invoices.write":"Gérer les factures",
  "users.manage":"Gérer les comptes et les rôles","reports.read":"Consulter les rapports","accounting.write":"Saisir les écritures comptables et régularisations",
  "cash.read":"Consulter la caisse et ses clôtures","cash.write":"Ouvrir, clôturer et enregistrer les opérations de caisse",
  "settings.manage":"Gérer les paramètres","infrastructure.manage":"Administrer l’infrastructure",
};
const permissionKeys = Object.keys(permissionDescriptions) as [string,...string[]];
const createSchema = z.object({
  name: z.string().trim().min(2).max(80).regex(/^[\p{L}\p{N} _.-]+$/u),
  description: z.string().trim().max(300).optional().default(""),
  permissionKeys: z.array(z.enum(permissionKeys)).max(permissionKeys.length),
}).strict();
const patchSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("assign"), userId: z.string().min(1), roleId: z.string().min(1) }).strict(),
  z.object({ action: z.literal("permissions"), roleId: z.string().min(1), permissionKeys: z.array(z.enum(permissionKeys)).max(permissionKeys.length) }).strict(),
]);

async function authorize() {
  const session = await getAuthenticatedSession();
  if (!session) return { session: null, response: NextResponse.json({ error: "Authentification requise." }, { status: 401 }) };
  if (!session.permissions.includes("users.manage")) return { session: null, response: NextResponse.json({ error: "Permission insuffisante." }, { status: 403 }) };
  return { session, response: null };
}
function sameOrigin(request: NextRequest) { return request.headers.get("origin") === new URL(request.url).origin; }

export async function GET() {
  const auth = await authorize();
  if (!auth.session) return auth.response!;
  try {
    const roles = await prisma.role.findMany({
      where: { organizationId: auth.session.company.id },
      orderBy: { name: "asc" },
      include: {
        permissions: { include: { permission: { select: { key: true, description: true } } } },
        users: { select: { userId: true } },
      },
    });
    const users = await prisma.user.findMany({
      where: { organizationId: auth.session.company.id, status: "ACTIVE" },
      select: { id: true, fullName: true, username: true, roles: { select: { roleId: true } } },
      orderBy: { fullName: "asc" },
    });
    return NextResponse.json({
      roles: roles.map(role => ({ id: role.id, name: role.name, description: role.description, permissions: role.permissions.map(p => p.permission.key), usersCount: role.users.length, system: ["Administrateur","Utilisateur"].includes(role.name) })),
      users: users.map(user => ({ id: user.id, fullName: user.fullName, username: user.username, roleIds: user.roles.map(r => r.roleId) })),
      availablePermissions: Object.entries(permissionDescriptions).map(([key, description]) => ({ key, description })),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch { return NextResponse.json({ error: "Rôles indisponibles." }, { status: 503 }); }
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  const auth = await authorize();
  if (!auth.session) return auth.response!;
  let input: z.infer<typeof createSchema>;
  try { input = createSchema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Informations du rôle invalides." }, { status: 400 }); }
  try {
    const role = await prisma.$transaction(async tx => {
      const created = await tx.role.create({ data: { organizationId: auth.session!.company.id, name: input.name, description: input.description || null } });
      for (const key of input.permissionKeys) {
        const permission = await tx.permission.upsert({ where: { key }, create: { key, description: permissionDescriptions[key] }, update: { description: permissionDescriptions[key] } });
        await tx.rolePermission.create({ data: { roleId: created.id, permissionId: permission.id } });
      }
      await tx.auditLog.create({ data: { organizationId: auth.session!.company.id, actorUserId: auth.session!.user.id, action: "ROLE_CREATED", resource: "Role", resourceId: created.id } });
      return created;
    });
    return NextResponse.json({ created: true, role: { id: role.id, name: role.name } }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof Error && error.message.includes("Unique constraint")) return NextResponse.json({ error: "Ce rôle existe déjà." }, { status: 409 });
    return NextResponse.json({ error: "Création du rôle impossible." }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  const auth = await authorize();
  if (!auth.session) return auth.response!;
  let input: z.infer<typeof patchSchema>;
  try { input = patchSchema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Modification du rôle invalide." }, { status: 400 }); }
  try {
    if (input.action === "assign") {
      const [user, role] = await Promise.all([
        prisma.user.findFirst({ where: { id: input.userId, organizationId: auth.session.company.id, status: "ACTIVE" }, include: { roles: { include: { role: true } } } }),
        prisma.role.findFirst({ where: { id: input.roleId, organizationId: auth.session.company.id } }),
      ]);
      if (!user || !role) return NextResponse.json({ error: "Utilisateur ou rôle introuvable dans cette entreprise." }, { status: 404 });
      if (user.id === auth.session.user.id && user.roles.some(r => r.role.name === "Administrateur") && role.name !== "Administrateur") {
        return NextResponse.json({ error: "Vous ne pouvez pas retirer votre propre rôle Administrateur." }, { status: 409 });
      }
      if (user.roles.some(r => r.role.name === "Administrateur") && role.name !== "Administrateur") {
        const admins = await prisma.user.count({ where: { organizationId: auth.session.company.id, status: "ACTIVE", roles: { some: { role: { name: "Administrateur" } } } } });
        if (admins <= 1) return NextResponse.json({ error: "Le dernier administrateur ne peut pas perdre son rôle." }, { status: 409 });
      }
      await prisma.$transaction(async tx => {
        await tx.userRole.deleteMany({ where: { userId: user.id } });
        await tx.userRole.create({ data: { userId: user.id, roleId: role.id } });
        await tx.session.deleteMany({ where: { userId: user.id } });
        await tx.auditLog.create({ data: { organizationId: auth.session!.company.id, actorUserId: auth.session!.user.id, action: "USER_ROLE_ASSIGNED", resource: "User", resourceId: user.id, metadata: { roleId: role.id } } });
      });
    } else {
      const role = await prisma.role.findFirst({ where: { id: input.roleId, organizationId: auth.session.company.id } });
      if (!role) return NextResponse.json({ error: "Rôle introuvable." }, { status: 404 });
      if (role.name === "Administrateur" || role.name === "Utilisateur") return NextResponse.json({ error: "Les rôles système ne peuvent pas être modifiés." }, { status: 409 });
      await prisma.$transaction(async tx => {
        await tx.rolePermission.deleteMany({ where: { roleId: role.id } });
        for (const key of input.permissionKeys) {
          const permission = await tx.permission.upsert({ where: { key }, create: { key, description: permissionDescriptions[key] }, update: { description: permissionDescriptions[key] } });
          await tx.rolePermission.create({ data: { roleId: role.id, permissionId: permission.id } });
        }
        await tx.auditLog.create({ data: { organizationId: auth.session!.company.id, actorUserId: auth.session!.user.id, action: "ROLE_PERMISSIONS_UPDATED", resource: "Role", resourceId: role.id } });
      });
    }
    return NextResponse.json({ updated: true }, { headers: { "Cache-Control": "no-store" } });
  } catch { return NextResponse.json({ error: "Modification du rôle impossible." }, { status: 503 }); }
}

export async function DELETE(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  const auth = await authorize();
  if (!auth.session) return auth.response!;
  const roleId = request.nextUrl.searchParams.get("roleId");
  if (!roleId) return NextResponse.json({ error: "Rôle requis." }, { status: 400 });
  const role = await prisma.role.findFirst({ where: { id: roleId, organizationId: auth.session.company.id } });
  if (!role) return NextResponse.json({ error: "Rôle introuvable." }, { status: 404 });
  if (["Administrateur","Utilisateur"].includes(role.name)) return NextResponse.json({ error: "Un rôle système ne peut pas être supprimé." }, { status: 409 });
  const assigned = await prisma.userRole.count({ where: { roleId } });
  if (assigned > 0) return NextResponse.json({ error: "Ce rôle est encore attribué. Réaffectez d’abord ses utilisateurs." }, { status: 409 });
  await prisma.$transaction([
    prisma.role.delete({ where: { id: role.id } }),
    prisma.auditLog.create({ data: { organizationId: auth.session.company.id, actorUserId: auth.session.user.id, action: "ROLE_DELETED", resource: "Role", resourceId: role.id } }),
  ]);
  return NextResponse.json({ deleted: true }, { headers: { "Cache-Control": "no-store" } });
}
