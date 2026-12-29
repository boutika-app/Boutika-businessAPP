import { redirect } from "next/navigation";
import { getAuthenticatedSession } from "../../server/auth/session";
import ReportsClient from "./reports-client";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const session = await getAuthenticatedSession();
  if (!session) redirect("/connexion");
  if (!session.permissions.includes("reports.read")) redirect("/accueil");
  return <ReportsClient />;
}
