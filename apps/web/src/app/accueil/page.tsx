import { redirect } from "next/navigation";
import { getAuthenticatedSession } from "../../server/auth/session";
import DashboardClient from "./dashboard-client";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getAuthenticatedSession();
  if (!session) redirect("/connexion");
  return <DashboardClient company={session.company} user={session.user} permissions={session.permissions} />;
}
