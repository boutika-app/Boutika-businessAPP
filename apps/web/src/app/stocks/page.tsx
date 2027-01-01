import { redirect } from "next/navigation";
import Link from "next/link";
import { getAuthenticatedSession } from "../../server/auth/session";
import StockClient from "./stock-client";
export const dynamic = "force-dynamic";
export default async function StockPage() {
 const session=await getAuthenticatedSession();
 if(!session)redirect("/connexion");
 if(!session.permissions.includes("stock.read"))redirect("/accueil");
 return <main className="module-screen stock-reference-screen">
  <header className="module-header stock-reference-header">
   <Link href="/accueil" className="stock-header-menu" aria-label="Accueil">☰</Link>
   <div className="stock-reference-brand"><span className="stock-brand-mark" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M5 8h6l4.5 23h22l5-16H14M17 21h22M20 27h17" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/><circle cx="19" cy="38" r="3" fill="none" stroke="currentColor" strokeWidth="3"/><circle cx="35" cy="38" r="3" fill="none" stroke="currentColor" strokeWidth="3"/></svg></span><div><strong>BOUTIK<span>ä</span></strong><small>Gérez votre stock en toute confiance !</small></div></div>
   <div className="stock-header-actions"><Link href="/notifications" aria-label="Notifications">♧</Link><Link href="/compte" aria-label="Mon compte">♙</Link></div>
  </header>
  <section className="module-content stock-reference-content"><StockClient canWrite={session.permissions.includes("stock.write")} canManageProducts={session.permissions.includes("products.write")} currency={session.company.currency}/></section>
 </main>;
}
