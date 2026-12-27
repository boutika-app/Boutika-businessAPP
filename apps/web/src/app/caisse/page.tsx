import { redirect } from "next/navigation";
import { getAuthenticatedSession } from "../../server/auth/session";
import CashClient from "./cash-client";

export const dynamic = "force-dynamic";

export default async function CashPage() {
  const session = await getAuthenticatedSession();
  if (!session) redirect("/connexion");
  if (!session.permissions.includes("cash.read")) redirect("/accueil");
  return <CashClient canWrite={session.permissions.includes("cash.write")} currency={session.company.currency} />;
}
