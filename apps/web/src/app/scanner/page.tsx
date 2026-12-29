import { redirect } from "next/navigation";
import Link from "next/link";
import { getAuthenticatedSession } from "../../server/auth/session";
import SalesScannerClient from "./scanner-client";
export const dynamic = "force-dynamic";
export default async function ScannerPage() {
 const session=await getAuthenticatedSession();
 if(!session)redirect("/connexion");
 if(!session.permissions.includes("sales.read"))redirect("/accueil");
 return <main className="module-screen"><header className="module-header"><Link href="/accueil">← Tableau de bord</Link><div><strong>BOUTIKä</strong><span>Vérification QR code</span></div></header><section className="module-content"><p className="module-kicker">CONTRÔLE DES DOCUMENTS</p><h1>Scanner QR code</h1><p className="module-subtitle">Scannez le code d’un ticket ou recherchez une vente avec sa référence.</p><SalesScannerClient currency={session.company.currency}/></section></main>;
}
