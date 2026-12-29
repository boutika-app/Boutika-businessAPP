import { redirect } from "next/navigation";
import { getAuthenticatedSession } from "../../server/auth/session";
import AccountingClient from "./accounting-client";

export const dynamic = "force-dynamic";

export default async function AccountingPage() {
  const session = await getAuthenticatedSession();
  if (!session) redirect("/connexion");
  if (!session.permissions.includes("reports.read")) redirect("/accueil");
  return <AccountingClient currency={session.company.currency} />;
}
