import { cookies } from "next/headers";
import { prisma, withDatabaseRetry } from "../infrastructure/prisma";
import { hashSessionToken } from "./password";

export async function getAuthenticatedSession() {
  const token = (await cookies()).get("boutika_session")?.value;
  if (!token) return null;

  const now = new Date();
  const session = await withDatabaseRetry(() => prisma.session.findUnique({
    where: { tokenHash: hashSessionToken(token) },
    include: {
      user: {
        include: {
          roles: {
            include: {
              role: {
                include: { permissions: { include: { permission: { select: { key: true } } } } },
              },
            },
          },
          organization: {
            include: {
              licenses: {
                where: { status: "ACTIVE", OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
                select: { id: true },
              },
            },
          },
        },
      },
    },
  }));

  if (!session || session.expiresAt <= now || session.user.status !== "ACTIVE") return null;
  if (session.user.organization.licenses.length === 0) return null;

  const permissions = [...new Set(session.user.roles.flatMap(userRole =>
    userRole.role.permissions.map(rolePermission => rolePermission.permission.key),
  ))];

  return {
    user: { id: session.user.id, fullName: session.user.fullName, username: session.user.username, avatarUrl: session.user.avatarUrl },
    company: {
      id: session.user.organization.id,
      name: session.user.organization.name,
      logoUrl: session.user.organization.logoUrl,
      currency: session.user.organization.currency,
    },
    permissions,
  };
}

export async function hasPermission(permission: string): Promise<boolean> {
  const session = await getAuthenticatedSession();
  return session?.permissions.includes(permission) ?? false;
}
