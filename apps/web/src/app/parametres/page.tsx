import { redirect } from "next/navigation";
import { getAuthenticatedSession } from "../../server/auth/session";
import { prisma } from "../../server/infrastructure/prisma";
import ParametresClient from "./parametres-client";

export const dynamic = "force-dynamic";

export default async function ParametresPage() {
  const session = await getAuthenticatedSession();
  if (!session) redirect("/connexion");
  const license = await prisma.license.findFirst({
    where: { organizationId: session.company.id },
    orderBy: { createdAt: "desc" },
    select: { status: true, createdAt: true, activatedAt: true, expiresAt: true, maxDevices: true },
  });
  return <ParametresClient permissions={session.permissions} license={license ? {
    status: license.status,
    createdAt: license.createdAt.toISOString(),
    activatedAt: license.activatedAt?.toISOString() ?? null,
    expiresAt: license.expiresAt?.toISOString() ?? null,
    maxDevices: license.maxDevices,
  } : null} />;
}
