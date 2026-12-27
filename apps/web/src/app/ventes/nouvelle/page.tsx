import { redirect } from "next/navigation";
import Link from "next/link";
import { getAuthenticatedSession } from "../../../server/auth/session";
import SalesClient from "../sales-client";
export const dynamic = "force-dynamic";
export default async function NewSalePage() {
  const session = await getAuthenticatedSession();
  if (!session) redirect("/connexion");
  if (!session.permissions.includes("sales.write")) redirect("/accueil");
  return <main className="module-screen"><header className="module-header"><Link href="/accueil">← Tableau de bord</Link><div><strong>BOUTIKä</strong><span>Nouvelle vente</span></div></header><section className="module-content"><p className="module-kicker">POINT DE VENTE</p><h1>Nouvelle vente</h1><p className="module-subtitle">Sélectionnez le client et ajoutez les articles au panier.</p><SalesClient canWrite={session.permissions.includes("sales.write")} currency={session.company.currency} initialView="pos"/></section></main>;
}