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
        <Link href="/accueil" aria-label="Retour à l'accueil" className="sales-header-menu">☰</Link>
        <div className="sales-reference-brand">
          <span className="sales-brand-mark" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M5 8h6l4.5 23h22l5-16H14M17 21h22M20 27h17" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/><circle cx="19" cy="38" r="3" fill="none" stroke="currentColor" strokeWidth="3"/><circle cx="35" cy="38" r="3" fill="none" stroke="currentColor" strokeWidth="3"/></svg></span>
          <div><strong>BOUTIK<span>ä</span></strong><small>Gérez votre boutique, gérez mieux !</small></div>
        </div>
        <div className="sales-header-actions"><Link href="/notifications" aria-label="Notifications">♧</Link><Link href="/administration" aria-label="Paramètres">⚙</Link></div>
      </header>
      <section className="sales-reference-title">
        <span className="sales-reference-title-icon">▣</span>
        <div><h1>Ventes</h1><p>Enregistrez vos ventes rapidement</p></div>
        <span className="sales-reference-date">Aujourd’hui⌄</span>
      </section>
      <section className="module-content sales-reference-content">
        <SalesClient canWrite={session.permissions.includes("sales.write")} currency={session.company.currency} initialView="pos" />
      </section>
    </main>
  );
}
