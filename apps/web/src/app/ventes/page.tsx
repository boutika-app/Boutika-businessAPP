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
    <main className="module-screen sales-reference-screen">
      <header className="module-header sales-reference-header">
        <Link href="/accueil" aria-label="Retour à l'accueil">☰</Link>
        <div className="sales-reference-brand"><strong>BOUTIK<span>ä</span></strong><span>Gérez vos ventes simplement</span></div>
        <Link href="/notifications" aria-label="Notifications">♧</Link>
      </header>
      <section className="sales-reference-title">
        <span className="sales-reference-title-icon">▣</span>
        <div><h1>Ventes</h1><p>Enregistrez vos ventes rapidement</p></div>
        <span className="sales-reference-date">Aujourd’hui⌄</span>
      </section>
      <section className="module-content sales-reference-content">
        <SalesClient canWrite={session.permissions.includes("sales.write")} currency={session.company.currency} initialView="pos" />
      </section>
      <nav className="sales-reference-bottom" aria-label="Navigation principale">
        <Link href="/accueil">⌂<span>Accueil</span></Link><Link className="active" href="/ventes">🛒<span>Ventes</span></Link><Link href="/produits">◇<span>Produits</span></Link><Link href="/rapports">▥<span>Rapports</span></Link><Link href="/accueil#dashboard-activity">•••<span>Plus</span></Link>
      </nav>
    </main>
  );
}
