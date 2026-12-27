import { redirect } from "next/navigation";
import Link from "next/link";
import { getAuthenticatedSession } from "../../server/auth/session";
import SalesClient from "./sales-client";

export const dynamic = "force-dynamic";

export default async function SalesPage() {
  const session = await getAuthenticatedSession();
  if (!session) redirect("/connexion");
  if (!session.permissions.includes("sales.read")) redirect("/accueil");
  return (
    <main className="module-screen">
      <header className="module-header"><Link href="/accueil">← Tableau de bord</Link><div><strong>BOUTIKä</strong><span>Point de vente & historique</span></div></header>
      <section className="module-content">
        <p className="module-kicker">GESTION COMMERCIALE</p>
        <h1>Ventes</h1>
        <p className="module-subtitle">Enregistrez une vente et consultez les opérations de votre entreprise.</p>
        <SalesClient canWrite={session.permissions.includes("sales.write")} currency={session.company.currency} initialView="history" />
      </section>
    </main>
  );
}
