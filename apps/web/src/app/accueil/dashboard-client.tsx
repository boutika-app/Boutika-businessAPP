"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Company = { id: string; name: string; logoUrl: string | null; currency: string };
type User = { id: string; fullName: string; username: string };
type DashboardSummary = { period: string; metrics: { productsCount: number; categoriesCount: number; lowStockCount: number; salesCount: number; revenue: number; inventoryCost: number }; lowStock: { id: string; name: string; sku: string; quantity: number; minimum: number }[]; recentMovements: { id: string; type: string; quantity: number; product: string; sku: string; createdAt: string }[] };
const tiles = [
  { icon: "▦", label: "Tableau de bord", description: "Vue d'ensemble de votre activité", href: "/accueil", available: true },
  { icon: "▤", label: "Produits", description: "Catalogue réel, catégories et tarifs", href: "/produits", available: true },
  { icon: "▥", label: "Stocks", description: "Quantités, entrées et sorties", href: "/stocks", available: true },
  { icon: "▣", label: "Ventes / Caisse", description: "Module en préparation", href: "", available: false },
  { icon: "▧", label: "Achats", description: "Module en préparation", href: "", available: false },
  { icon: "▨", label: "Facturation", description: "Module en préparation", href: "", available: false },
  { icon: "◷", label: "Rapports", description: "Module en préparation", href: "", available: false },
  { icon: "⚙", label: "Administration", description: "Paramètres et infrastructure", href: "/administration", available: true },
] as const;

export default function DashboardClient({ company, user, permissions }: { company: Company; user: User; permissions: string[] }) {
  const router = useRouter();
  const [online, setOnline] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [summaryError, setSummaryError] = useState("");
  const visibleTiles = tiles.filter(tile => {
    if (tile.label === "Produits") return permissions.includes("products.read");
    if (tile.label === "Stocks") return permissions.includes("stock.read");
    if (tile.label === "Administration") return permissions.includes("infrastructure.manage");
    return true;
  });

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  useEffect(() => {
    if (!permissions.includes("reports.read")) { setSummaryError("Les indicateurs ne sont pas autorisés pour votre rôle."); return; }
    let active = true;
    fetch("/api/dashboard/summary", { cache: "no-store" }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Indicateurs indisponibles.");
      if (active) setSummary(data as DashboardSummary);
    }).catch(error => { if (active) setSummaryError(error instanceof Error ? error.message : "Indicateurs indisponibles."); });
    return () => { active = false; };
  }, [permissions]);

  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/connexion");
      router.refresh();
    }
  }

  return (
    <main className="home-screen">
      <aside className="home-sidebar">
        <Link href="/accueil" className="home-brand">BOUTIK<span>ä</span></Link>
        <p>ESPACE DE GESTION</p>
        <nav aria-label="Navigation principale">
          {visibleTiles.map((tile, index) => tile.available ? (
            <Link key={tile.label} href={tile.href} className={index === 0 ? "active" : ""}>
              <span>{tile.icon}</span>{tile.label}
            </Link>
          ) : (
            <span key={tile.label} className="home-nav-disabled" aria-disabled="true" title="Module en préparation">
              <span>{tile.icon}</span>{tile.label}
            </span>
          ))}
        </nav>
        <div className="home-sidebar-foot">Built with DSQUARE Technologies _ DTECH  by Musagara Daniel</div>
      </aside>
      <section className="home-main">
        <header className="home-topbar">
          <span>Tableau de bord</span>
          <div className="home-topbar__right">
            <span className="connection-pill"><i className={online ? "is-online" : "is-offline"} />{online ? "En ligne" : "Hors connexion"}</span>
            <span className="home-user-label">{user.fullName}</span>
            <button type="button" onClick={logout} disabled={loggingOut}>{loggingOut ? "Déconnexion…" : "Déconnexion"}</button>
          </div>
        </header>
        <div className="home-content">
          <p className="home-kicker">VOTRE ESPACE PROFESSIONNEL</p>
          <h1>Bonjour {user.fullName.split(" ")[0]}</h1>
          <p className="home-subtitle">{company.name} — votre activité, en un seul endroit.</p>
          {company.logoUrl && <img src={company.logoUrl} alt={"Logo " + company.name} style={{ maxWidth: 96, maxHeight: 72, objectFit: "contain" }} />}
          <div className="home-welcome">
            <div><small>ESPACE OPÉRATIONNEL</small><h2>Votre gestion commence ici.</h2><p>Retrouvez les outils disponibles et identifiez les modules en cours de préparation.</p></div>
            <span className="home-welcome-mark">Bä</span>
          </div>
          <section className="dashboard-live">
            <div className="dashboard-live-heading"><div><small>ACTIVITÉ RÉELLE</small><h2>Vue de votre entreprise</h2></div><span>{summary?.period || "Chargement…"}</span></div>
            {summary ? <>
              <div className="dashboard-metrics">
                <article><small>Produits actifs</small><strong>{summary.metrics.productsCount}</strong></article>
                <article><small>Catégories</small><strong>{summary.metrics.categoriesCount}</strong></article>
                <article><small>Stocks faibles</small><strong>{summary.metrics.lowStockCount}</strong></article>
                <article><small>Ventes enregistrées</small><strong>{summary.metrics.salesCount}</strong></article>
                <article><small>Chiffre d’affaires calculé</small><strong>{summary.metrics.revenue.toLocaleString("fr-FR")} {company.currency}</strong></article>
                <article><small>Valeur d’achat du stock</small><strong>{summary.metrics.inventoryCost.toLocaleString("fr-FR")} {company.currency}</strong></article>
              </div>
              {summary.lowStock.length > 0 && <div className="dashboard-low-stock"><h3>Produits à réapprovisionner</h3>{summary.lowStock.map(item=><div key={item.id}><span>{item.name}<small>{item.sku}</small></span><strong>{item.quantity} / seuil {item.minimum}</strong></div>)}</div>}
              {summary.recentMovements.length > 0 && <div className="dashboard-recent-movements"><h3>Derniers mouvements de stock</h3>{summary.recentMovements.map(item=><div key={item.id}><span>{item.product}<small>{item.sku} · {new Date(item.createdAt).toLocaleDateString("fr-FR")}</small></span><strong className={item.quantity<0?"movement-out":"movement-in"}>{item.quantity>0?"+":""}{item.quantity}</strong></div>)}</div>}
            </> : <p className="dashboard-summary-state">{summaryError || "Chargement des indicateurs depuis la base de données…"}</p>}
          </section>
          <h2 className="home-section-title">Accès rapides</h2>
          <div className="home-tiles">
            {visibleTiles.map(tile => tile.available ? (
              <Link key={tile.label} href={tile.href} className="home-tile">
                <span>{tile.icon}</span><strong>{tile.label}</strong><small>{tile.description}</small><b>→</b>
              </Link>
            ) : (
              <article key={tile.label} className="home-tile home-tile--disabled" aria-disabled="true">
                <span>{tile.icon}</span><strong>{tile.label}</strong><small>{tile.description}</small><em>Prochain jalon</em>
              </article>
            ))}
          </div>
        </div>
        <footer className="home-footer"><span>Built with DSQUARE Technologies _ DTECH  by Musagara Daniel</span><span>Copyright © 2027</span></footer>
      </section>
    </main>
  );
}
