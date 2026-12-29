import { redirect } from "next/navigation";
import Link from "next/link";
import { getAuthenticatedSession } from "../../server/auth/session";
import BusinessDirectoryClient from "../components/business-directory-client";
export const dynamic = "force-dynamic";
export default async function ClientsPage() {
  const session = await getAuthenticatedSession();
  if (!session) redirect("/connexion");
  if (!session.permissions.includes("sales.read")) redirect("/accueil");
  return <main className="module-screen"><header className="module-header"><Link href="/accueil">← Tableau de bord</Link><div><strong>BOUTIKä</strong><span>Répertoire des clients</span></div></header><section className="module-content"><p className="module-kicker">GESTION COMMERCIALE</p><h1>Clients</h1><p className="module-subtitle">Centralisez les coordonnées de vos clients et retrouvez-les lors de l’enregistrement d’une vente.</p><BusinessDirectoryClient kind="clients" endpoint="/api/clients"/></section></main>;
}