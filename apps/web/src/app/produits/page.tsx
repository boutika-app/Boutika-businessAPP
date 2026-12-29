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
    <main className="module-screen products-reference-screen">
      <header className="module-header products-reference-header">
        <Link href="/accueil">☰</Link>
        <div className="products-reference-brand"><strong>BOUTIK<span>ä</span></strong><span>Gérez vos produits en toute simplicité !</span></div>
        <Link className="products-reference-company" href="/administration" aria-label={"Entreprise : "+session.company.name}>
          {session.company.logoUrl ? <img src={session.company.logoUrl} alt={"Logo "+session.company.name}/> : <span aria-hidden="true">⚙</span>}
        </Link>
      </header>
      <section className="module-content products-reference-content">
        <ProductsClient canWrite={session.permissions.includes("products.write")} canManageDemo={session.permissions.includes("users.manage")} canSell={session.permissions.includes("sales.write")} currency={session.company.currency} />
      </section>
    </main>
  );
}
