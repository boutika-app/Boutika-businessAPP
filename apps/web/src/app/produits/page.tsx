import { redirect } from "next/navigation";
import Link from "next/link";
import { getAuthenticatedSession } from "../../server/auth/session";
import ProductsClient from "./products-client";

export const dynamic = "force-dynamic";

export default async function ProductsPage() {
  const session = await getAuthenticatedSession();
  if (!session) redirect("/connexion");
  if (!session.permissions.includes("products.read")) redirect("/accueil");
  return (
    <main className="module-screen products-reference-screen">
      <header className="module-header products-reference-header">
        <Link href="/accueil" className="products-header-menu" aria-label="Accueil">☰</Link>
        <div className="products-reference-brand">
          <span className="products-brand-mark" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M5 8h6l4.5 23h22l5-16H14M17 21h22M20 27h17" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/><circle cx="19" cy="38" r="3" fill="none" stroke="currentColor" strokeWidth="3"/><circle cx="35" cy="38" r="3" fill="none" stroke="currentColor" strokeWidth="3"/></svg></span>
          <div><strong>BOUTIK<span>ä</span></strong><small>Gérez vos produits en toute simplicité !</small></div>
        </div>
        <div className="products-header-actions"><Link href="/notifications" aria-label="Notifications">♧</Link><Link href="/compte" aria-label="Mon compte">♙</Link></div>
      </header>
      <section className="module-content products-reference-content">
        <ProductsClient canWrite={session.permissions.includes("products.write")} canManageDemo={session.permissions.includes("users.manage")} canSell={session.permissions.includes("sales.write")} currency={session.company.currency} />
      </section>
    </main>
  );
}
