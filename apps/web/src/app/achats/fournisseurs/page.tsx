import {redirect} from "next/navigation";
import Link from "next/link";
import {getAuthenticatedSession} from "../../../server/auth/session";
import SupplierBalancesClient from "./supplier-balances-client";
export const dynamic="force-dynamic";
export default async function SupplierBalancesPage(){
 const session=await getAuthenticatedSession();
 if(!session)redirect("/connexion");
 if(!session.permissions.includes("purchases.read"))redirect("/accueil");
 return <main className="module-screen"><header className="module-header"><Link href="/achats">← Retour aux achats</Link><div><strong>BOUTIKä</strong><span>Comptes fournisseurs</span></div></header><section className="module-content"><SupplierBalancesClient currency={session.company.currency} canWrite={session.permissions.includes("purchases.write")}/></section></main>;
}
