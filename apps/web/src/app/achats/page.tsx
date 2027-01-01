import { redirect } from "next/navigation";
import Link from "next/link";
import { getAuthenticatedSession } from "../../server/auth/session";
import PurchasesClient from "./purchases-client";
export const dynamic = "force-dynamic";
export default async function PurchasesPage() {
 const session=await getAuthenticatedSession();
 if(!session)redirect("/connexion");
 if(!session.permissions.includes("purchases.read"))redirect("/accueil");
 return <main className="module-screen purchases-reference-screen">
  <header className="module-header purchases-reference-header">
   <Link href="/accueil" className="purchases-header-menu" aria-label="Accueil">☰</Link>
   <div className="purchases-reference-brand"><span className="purchases-brand-mark" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M4 12h5l4 20h23l5-15H12M16 22h22M18 27h18" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/><circle cx="18" cy="38" r="3" fill="none" stroke="currentColor" strokeWidth="3"/><circle cx="34" cy="38" r="3" fill="none" stroke="currentColor" strokeWidth="3"/></svg></span><div><strong>BOUTIK<span>ä</span></strong><small>Gérez vos achats en toute simplicité !</small></div></div>
   <div className="purchases-header-actions"><Link href="/notifications" aria-label="Notifications">♧</Link><Link href="/compte" aria-label="Mon compte">♙</Link></div>
  </header>
  <section className="module-content purchases-reference-content"><PurchasesClient currency={session.company.currency} canWrite={session.permissions.includes("purchases.write")}/></section>
 </main>;
}
