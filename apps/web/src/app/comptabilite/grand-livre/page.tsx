import { redirect } from "next/navigation";
import { getAuthenticatedSession } from "../../../server/auth/session";
import GeneralLedgerClient from "./general-ledger-client";

export const dynamic = "force-dynamic";

export default async function GeneralLedgerPage() {
  const session = await getAuthenticatedSession();
  if (!session) redirect("/connexion");
  if (!session.permissions.includes("reports.read")) redirect("/accueil");
  return <GeneralLedgerClient currency={session.company.currency} canWrite={session.permissions.includes("accounting.write")} />;
}
