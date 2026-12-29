import { redirect } from "next/navigation";
import Link from "next/link";
import { getAuthenticatedSession } from "../../server/auth/session";
import RequisitionsClient from "./requisitions-client";

export const dynamic = "force-dynamic";

export default async function RequisitionsPage() {
  const session = await getAuthenticatedSession();
  if (!session) redirect("/connexion");
  if (!session.permissions.includes("requisitions.read")) redirect("/accueil");
  return <main className="module-screen">
    <header className="module-header"><Link href="/accueil">← Tableau de bord</Link><div><strong>BOUTIKä</strong><span>Demandes internes d’approvisionnement</span></div></header>
    <section className="module-content"><p className="module-kicker">CIRCUIT DE VALIDATION</p><h1>Réquisitions</h1><p className="module-subtitle">Demander des articles, faire valider les quantités puis enregistrer les réceptions en stock.</p>
      <RequisitionsClient canWrite={session.permissions.includes("requisitions.write")} canApprove={session.permissions.includes("requisitions.approve")} currency={session.company.currency}/>
    </section>
  </main>;
}
