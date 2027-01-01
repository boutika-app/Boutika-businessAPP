import { redirect } from "next/navigation";
import Link from "next/link";
import { getAuthenticatedSession } from "../../server/auth/session";
import RequisitionsClient from "./requisitions-client";

export const dynamic = "force-dynamic";

export default async function RequisitionsPage() {
  const session = await getAuthenticatedSession();
  if (!session) redirect("/connexion");
  if (!session.permissions.includes("requisitions.read")) redirect("/accueil");
  return (
    <main className="module-screen requisitions-reference-screen">
      <header className="module-header requisitions-reference-header">
        <Link href="/accueil" className="requisitions-header-menu" aria-label="Accueil">☰</Link>
        <div className="requisitions-reference-brand">
          <span className="requisitions-brand-mark" aria-hidden="true">
            <svg viewBox="0 0 48 48"><path d="M5 8h6l4.5 23h22l5-16H14M17 21h22M20 27h17" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/><circle cx="19" cy="38" r="3" fill="none" stroke="currentColor" strokeWidth="3"/><circle cx="35" cy="38" r="3" fill="none" stroke="currentColor" strokeWidth="3"/></svg>
          </span>
          <div><strong>BOUTIK<span>ä</span></strong><small>Gérez vos réquisitions en toute simplicité !</small></div>
        </div>
        <div className="requisitions-header-actions">
          <Link href="/notifications" aria-label="Notifications">♧</Link>
          <Link href="/compte" aria-label="Compte utilisateur">♙</Link>
        </div>
      </header>
      <section className="module-content requisitions-reference-content">
        <div className="requisitions-title-band">
          <span className="requisitions-title-icon" aria-hidden="true">▤</span>
          <div><h1>Réquisition</h1><p>Demandez et gérez vos articles</p></div>
        </div>
        <RequisitionsClient canWrite={session.permissions.includes("requisitions.write")} canApprove={session.permissions.includes("requisitions.approve")} currency={session.company.currency}/>
      </section>
    </main>
  );
}
