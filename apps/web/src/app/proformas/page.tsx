import {redirect} from "next/navigation";
import Link from "next/link";
import {getAuthenticatedSession} from "../../../server/auth/session";
import ProformasClient from "./proformas-client";
export const dynamic="force-dynamic";
export default async function ProformasPage(){const session=await getAuthenticatedSession();if(!session)redirect("/connexion");if(!session.permissions.includes("sales.read"))redirect("/accueil");return <main className="module-screen"><header className="module-header"><Link href="/accueil">← Tableau de bord</Link><div><strong>BOUTIKä</strong><span>Documents commerciaux</span></div></header><section className="module-content"><p className="module-kicker">DEVIS ET OFFRES COMMERCIALES</p><h1>Factures pro forma</h1><p className="module-subtitle">Créez un devis, consultez son historique et imprimez-le. Une pro forma ne déclenche ni vente ni mouvement de stock.</p><ProformasClient currency={session.company.currency} canWrite={session.permissions.includes("sales.write")}/></section></main>}
