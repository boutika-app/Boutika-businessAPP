import { redirect } from "next/navigation";
import Link from "next/link";
import { getAuthenticatedSession } from "../../server/auth/session";
import InvoicesClient from "./invoices-client";
export const dynamic="force-dynamic";
export default async function InvoicesPage(){
 const session=await getAuthenticatedSession();if(!session)redirect("/connexion");if(!session.permissions.includes("sales.read"))redirect("/accueil");
 return <main className="module-screen"><header className="module-header"><Link href="/accueil">← Tableau de bord</Link><div><strong>BOUTIKä</strong><span>Facturation</span></div></header><section className="module-content"><p className="module-kicker">GESTION DES DOCUMENTS</p><h1>Factures</h1><p className="module-subtitle">Retrouvez les factures générées depuis les ventes, consultez leur contenu et imprimez facture ou ticket.</p><InvoicesClient currency={session.company.currency}/></section></main>;
}
