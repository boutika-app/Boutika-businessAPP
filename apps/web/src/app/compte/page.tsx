import {redirect} from "next/navigation";
import Link from "next/link";
import {getAuthenticatedSession} from "../../../server/auth/session";
import AccountClient from "./account-client";
export const dynamic="force-dynamic";
export default async function AccountPage(){const session=await getAuthenticatedSession();if(!session)redirect("/connexion");return <main className="module-screen"><header className="module-header"><Link href="/accueil">← Tableau de bord</Link><div><strong>BOUTIKä</strong><span>Espace personnel</span></div></header><section className="module-content"><p className="module-kicker">SÉCURITÉ ET IDENTITÉ</p><h1>Mon compte</h1><p className="module-subtitle">Gérez votre identité, votre photo et vos accès personnels. Les changements importants sont signalés à l’administration.</p><AccountClient/></section></main>}
