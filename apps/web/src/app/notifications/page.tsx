import {redirect} from "next/navigation";
import Link from "next/link";
import {getAuthenticatedSession} from "../../../server/auth/session";
import NotificationsClient from "./notifications-client";
export const dynamic="force-dynamic";
export default async function NotificationsPage(){const session=await getAuthenticatedSession();if(!session)redirect("/connexion");return <main className="module-screen"><header className="module-header"><Link href="/accueil">← Tableau de bord</Link><div><strong>BOUTIKä</strong><span>Centre de notifications</span></div></header><section className="module-content"><p className="module-kicker">ALERTES ET ACTIVITÉS</p><h1>Notifications</h1><p className="module-subtitle">Consultez les événements et modifications concernant votre compte.</p><NotificationsClient/></section></main>}
