import { redirect } from "next/navigation";
import { getAuthenticatedSession } from "../../server/auth/session";
import AdministrationClient from "./administration-client";

export const dynamic = "force-dynamic";

export default async function AdministrationPage() {
  const session = await getAuthenticatedSession();
  if (!session) redirect("/connexion");
  return <AdministrationClient />;
}
