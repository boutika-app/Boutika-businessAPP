import { redirect } from "next/navigation";
import Link from "next/link";
import { getAuthenticatedSession } from "../../server/auth/session";
import BusinessDirectoryClient from "../components/business-directory-client";
export const dynamic = "force-dynamic";
export default async function SuppliersPage() {
  const session = await getAuthenticatedSession();
  if (!session) redirect("/connexion");
  if (!session.permissions.includes("purchases.read")) redirect("/accueil");
  return <main className="module-screen"><header className="module-header"><Link href="/accueil">← Tableau de bord</Link><div><strong>BOUTIKä</strong><span>Répertoire des fournisseurs</span></div></header><section className="module-content"><p className="module-kicker">APPROVISIONNEMENT</p><h1>Fournisseurs</h1><p className="module-subtitle">Gérez les partenaires d’approvisionnement et reliez-les aux prochains achats.</p><BusinessDirectoryClient kind="fournisseurs" endpoint="/api/suppliers"/></section></main>;
}