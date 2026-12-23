import { redirect } from "next/navigation";
import { getAuthenticatedSession } from "../../server/auth/session";
import ProductsClient from "./products-client";

export const dynamic = "force-dynamic";

export default async function ProductsPage() {
  const session = await getAuthenticatedSession();
  if (!session) redirect("/connexion");
  if (!session.permissions.includes("products.read")) redirect("/accueil");
  return (
    <main className="module-screen">
      <header className="module-header"><a href="/accueil">← Tableau de bord</a><div><strong>BOUTIKä</strong><span>Catalogue & catégories</span></div></header>
      <section className="module-content"><p className="module-kicker">GESTION COMMERCIALE</p><h1>Produits et catégories</h1><p className="module-subtitle">Gérez votre catalogue, vos prix et vos niveaux de stock.</p><ProductsClient canWrite={session.permissions.includes("products.write")} currency={session.company.currency} /></section>
    </main>
  );
}
