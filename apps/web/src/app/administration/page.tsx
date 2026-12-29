import { redirect } from "next/navigation";
import { getAuthenticatedSession } from "../../server/auth/session";
import AdministrationClient from "./administration-client";

export const dynamic = "force-dynamic";

export default async function AdministrationPage() {
  const session = await getAuthenticatedSession();
  if (!session) redirect("/connexion");
  if (!session.permissions.some(permission => ["infrastructure.manage", "users.manage", "settings.manage"].includes(permission))) redirect("/accueil");
  return <AdministrationClient permissions={session.permissions} />;
}
