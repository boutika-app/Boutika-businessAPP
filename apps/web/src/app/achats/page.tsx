import { redirect } from "next/navigation";
import Link from "next/link";
import { getAuthenticatedSession } from "../../server/auth/session";
import PurchasesClient from "./purchases-client";
export const dynamic = "force-dynamic";
export default async function PurchasesPage() {
  const session = await getAuthenticatedSession();
  if (!session) redirect("/connexion");
  if (!session.permissions.includes("purchases.read")) redirect("/accueil");
  return <main className="module-screen"><header className="module-header"><Link href="/accueil">← Tableau de bord</Link><div><strong>BOUTIKä</strong><span>Approvisionnement et achats</span></div></header><section className="module-content"><p className="module-kicker">GESTION DES APPROVISIONNEMENTS</p><h1>Achats</h1><p className="module-subtitle">Enregistrez les marchandises reçues, associez un fournisseur et mettez le stock à jour.</p><Link className="purchases-debts-link" href="/achats/fournisseurs">Suivre les dettes fournisseurs et enregistrer un règlement →</Link><PurchasesClient currency={session.company.currency} canWrite={session.permissions.includes("purchases.write")}/></section></main>;
}
