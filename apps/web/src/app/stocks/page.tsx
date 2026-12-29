import { redirect } from "next/navigation";
import Link from "next/link";
import { getAuthenticatedSession } from "../../server/auth/session";
import StockClient from "./stock-client";

export const dynamic = "force-dynamic";

export default async function StockPage() {
  const session = await getAuthenticatedSession();
  if (!session) redirect("/connexion");
  if (!session.permissions.includes("stock.read")) redirect("/accueil");
  return (
    <main className="module-screen">
      <header className="module-header"><Link href="/accueil">← Tableau de bord</Link><div><strong>BOUTIKä</strong><span>Gestion des stocks</span></div></header>
      <section className="module-content"><p className="module-kicker">GESTION COMMERCIALE</p><h1>Stocks et mouvements</h1><p className="module-subtitle">Suivez les quantités disponibles, les entrées, les sorties et les ajustements.</p><StockClient canWrite={session.permissions.includes("stock.write")} /></section>
    </main>
  );
}
