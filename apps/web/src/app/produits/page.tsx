import { redirect } from "next/navigation";
import Link from "next/link";
import { getAuthenticatedSession } from "../../server/auth/session";
import ProductsClient from "./products-client";

export const dynamic = "force-dynamic";

export default async function ProductsPage() {
  const session = await getAuthenticatedSession();
  if (!session) redirect("/connexion");
  if (!session.permissions.includes("products.read")) redirect("/accueil");
  return (
    <main className="module-screen">
      <header className="module-header"><Link href="/accueil">← Tableau de bord</Link><div><strong>BOUTIKä</strong><span>Catalogue & catégories</span></div></header>
      <section className="module-content"><p className="module-kicker">GESTION COMMERCIALE</p><h1>Produits et catégories</h1><p className="module-subtitle">Gérez votre catalogue, vos prix et vos niveaux de stock.</p><ProductsClient canWrite={session.permissions.includes("products.write")} canManageDemo={session.permissions.includes("users.manage")} canSell={session.permissions.includes("sales.write")} currency={session.company.currency} /></section>
    </main>
  );
}
