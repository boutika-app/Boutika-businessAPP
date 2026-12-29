"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Company = { id: string; name: string; logoUrl: string | null; currency: string };
type User = { id: string; fullName: string; username: string };
type Summary = {
  period: string;
  metrics: {
    productsCount: number; categoriesCount: number; lowStockCount: number; salesCount: number;
    revenue: number; revenueToday: number; revenueMonth: number; revenueYear: number; inventoryCost: number;
  };
  lowStock: { id: string; name: string; sku: string; quantity: number; minimum: number }[];
  recentMovements: { id: string; type: string; quantity: number; product: string; sku: string; createdAt: string }[];
  recentSales: { id: string; reference: string; amount: number; createdAt: string }[];
};

const modules = [
  { icon: "cart", label: "Ventes", description: "Enregistrer les ventes", href: "/ventes", available: true, tone: "violet" },
  { icon: "box", label: "Produits", description: "Catalogue et tarifs", href: "/produits", available: true, tone: "orange" },
  { icon: "boxes", label: "Stock", description: "Entrées et sorties", href: "/stocks", available: true, tone: "violet" },
  { icon: "calculator", label: "Comptabilité", description: "Suivi financier réel", href: "/comptabilite", available: true, tone: "orange" },
  { icon: "basket", label: "Achats", description: "Gestion des achats", href: "/achats", available: true, tone: "violet" },
  { icon: "users", label: "Clients", description: "Fichier clients", href: "/clients", available: true, tone: "orange" },
  { icon: "boxes", label: "Fournisseurs", description: "Fichier fournisseurs", href: "/fournisseurs", available: true, tone: "violet" },
  { icon: "clipboard", label: "Réquisition", description: "Demandes internes", href: "/requisitions", available: true, tone: "orange" },
  { icon: "file", label: "Facturation", description: "Factures clients", href: "/factures", available: true, tone: "violet" },
  { icon: "book", label: "Journal de ventes", description: "Historique des ventes", href: "/ventes", available: true, tone: "orange" },
  { icon: "chart", label: "Rapports", description: "Analyses et statistiques", href: "/rapports", available: true, tone: "violet" },
  { icon: "calculator", label: "Gestion de caisse", description: "Ouverture, dépenses et clôtures", href: "/caisse", available: true, tone: "orange" },
] as const;

type IconName = "cart" | "box" | "boxes" | "calculator" | "basket" | "clipboard" | "file" | "book" | "chart" | "bell" | "settings" | "home" | "users" | "more" | "scan" | "clock";
function Icon({ name, size = 34 }: { name: IconName; size?: number }) {
  const common = { width: size, height: size, viewBox: "0 0 48 48", fill: "none", stroke: "currentColor", strokeWidth: 3.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true as const };
  const drawings: Record<IconName, React.ReactNode> = {
    cart: <><path d="M5 8h6l4.5 23h22l5-16H14" /><path d="M17 21h22M20 27h17" /><circle cx="19" cy="38" r="3" /><circle cx="35" cy="38" r="3" /></>,
    box: <><path d="m24 4 18 10-18 10L6 14 24 4Z" /><path d="M6 14v20l18 10 18-10V14M24 24v20" /></>,
    boxes: <><rect x="17" y="4" width="14" height="13" rx="2" /><rect x="4" y="30" width="14" height="13" rx="2" /><rect x="30" y="30" width="14" height="13" rx="2" /><path d="M24 17v7M11 24h26M11 24v6M37 24v6" /></>,
    calculator: <><rect x="8" y="4" width="32" height="40" rx="4" /><path d="M15 12h18v8H15zM16 28h2m6 0h2m6 0h2M16 36h2m6 0h2m6 0h2" /></>,
    basket: <><path d="M5 20h38L39 42H9L5 20Z" /><path d="m13 20 11-15 11 15M17 25v11m14-11v11" /></>,
    clipboard: <><path d="M17 8H9v35h30V8h-8" /><rect x="17" y="4" width="14" height="9" rx="3" /><path d="m15 24 4 4 8-8m-12 17h18" /></>,
    file: <><path d="M11 4h19l8 8v32H11zM30 4v9h8M17 22h15M17 30h15M17 38h11" /></>,
    book: <><path d="M5 9c8-3 14-1 19 4v30c-5-5-11-7-19-4V9Zm38 0c-8-3-14-1-19 4v30c5-5 11-7 19-4V9Z" /></>,
    chart: <><path d="M6 42h38M11 36V25h8v11M23 36V16h8v20M35 36V7h8v29" /><path d="m9 18 11-7 8 3 13-10" /></>,
    bell: <><path d="M10 33h28l-4-6V18a10 10 0 0 0-20 0v9l-4 6Z" /><path d="M19 39a5 5 0 0 0 10 0" /></>,
    settings: <><path d="M20 5h8l2 5 5 2 5-2 4 7-4 4v6l4 4-4 7-5-2-5 2-2 5h-8l-2-5-5-2-5 2-4-7 4-4v-6l-4-4 4-7 5 2 5-2 2-5Z" /><circle cx="24" cy="24" r="7" /></>,
    home: <><path d="m5 22 19-16 19 16v20H28V29h-8v13H5V22Z" /></>,
    users: <><circle cx="18" cy="15" r="7" /><circle cx="35" cy="18" r="5" /><path d="M4 41v-4a14 14 0 0 1 28 0v4M31 30a11 11 0 0 1 13 10" /></>,
    more: <><circle cx="9" cy="24" r="3" fill="currentColor" /><circle cx="24" cy="24" r="3" fill="currentColor" /><circle cx="39" cy="24" r="3" fill="currentColor" /></>,
    scan: <><path d="M7 17V7h10M31 7h10v10M41 31v10H31M17 41H7V31" /><path d="M14 24h20M14 29h20M19 19v15M29 19v15" /></>,
    clock: <><circle cx="24" cy="24" r="19" /><path d="M24 12v13l9 6" /></>,
  };
  return <svg {...common}>{drawings[name]}</svg>;
}

const money = (n: number, currency: string) =>
  new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(n) + " " + currency;

function Sparkline({ tone }: { tone: string }) {
  const paths: Record<string, string> = {
    purple: "M2 36 C18 34 20 20 34 24 S52 18 65 23 S82 4 98 8",
    orange: "M2 37 C17 31 22 26 35 28 S52 14 66 20 S83 10 98 5",
    green: "M2 37 C18 34 25 25 39 27 S55 18 69 19 S84 4 98 3",
  };
  return <svg className={"revenue-sparkline revenue-sparkline--" + tone} viewBox="0 0 100 42" preserveAspectRatio="none" aria-hidden="true">
    <path className="spark-fill" d={paths[tone] + " L98 42 L2 42 Z"} />
    <path className="spark-line" d={paths[tone]} />
  </svg>;
}

export default function DashboardClient({ company, user, permissions }: { company: Company; user: User; permissions: string[] }) {
  const router = useRouter();
  const [online, setOnline] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [summaryError, setSummaryError] = useState("");
  const [moreOpen, setMoreOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [showAllActivities, setShowAllActivities] = useState(false);
  const allowed = modules.map((m) => ({
    ...m,
    available: m.available && (m.label === "Produits" ? permissions.includes("products.read") : m.label === "Stock" ? permissions.includes("stock.read") : m.label === "Ventes" || m.label === "Clients" ? permissions.includes("sales.read") : m.label === "Achats" || m.label === "Fournisseurs" ? permissions.includes("purchases.read") : m.label === "Rapports" || m.label === "Comptabilité" ? permissions.includes("reports.read") : m.label === "Gestion de caisse" ? permissions.includes("cash.read") : true),
  }));

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, []);

  useEffect(() => {
    if (!permissions.includes("reports.read")) { setSummaryError("Les indicateurs ne sont pas autorisés pour votre rôle."); return; }
    let active = true;
    fetch("/api/dashboard/summary", { cache: "no-store" })
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error || "Indicateurs indisponibles."); if (active) setSummary(d as Summary); })
      .catch((e) => { if (active) setSummaryError(e instanceof Error ? e.message : "Indicateurs indisponibles."); });
    return () => { active = false; };
  }, [permissions]);

  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try { await fetch("/api/auth/logout", { method: "POST" }); }
    finally { router.replace("/connexion"); router.refresh(); }
  }

  const recent = [
    ...(summary?.recentSales || []).map((s) => ({
      id: s.id, createdAt: s.createdAt, kind: "sale", title: "Nouvelle vente enregistrée",
      detail: "Il y a " + Math.max(1, Math.round((Date.now() - new Date(s.createdAt).getTime()) / 60000)) + " min · N° " + s.reference,
      value: money(s.amount, company.currency),
    })),
    ...(summary?.recentMovements || []).map((m) => ({
      id: m.id, createdAt: m.createdAt, kind: "stock", title: m.quantity > 0 ? "Produit ajouté en stock" : "Sortie de stock",
      detail: "Il y a " + Math.max(1, Math.round((Date.now() - new Date(m.createdAt).getTime()) / 60000)) + " min · " + m.product,
      value: (m.quantity > 0 ? "+" : "") + m.quantity + " pcs",
    })),
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 4);

  return <main className="boutika-dashboard">
    <section className="dashboard-hero">
      <div className="dashboard-hero-art" aria-hidden="true" />
      <div className="dashboard-hero-brand">
        <span className="dashboard-cart-mark"><Icon name="cart" size={66} /></span>
        <div><strong>BOUTIK<span>ä</span></strong><small>Gérez votre boutique,<br />simplifiez votre quotidien !</small></div>
      </div>
      <div className="dashboard-company-watermark" aria-hidden="true">
        {company.logoUrl
          ? <Image src={company.logoUrl} alt="" fill unoptimized sizes="(max-width: 420px) 42vw, 320px" className="dashboard-company-logo" />
          : <div className="dashboard-company-fallback"><Icon name="cart" size={76} /><span>{company.name.slice(0, 22)}</span></div>}
        <span className="dashboard-company-logo-filter" />
      </div>
      <div className="dashboard-profile">
        <div className="dashboard-profile-avatar"><span>{user.fullName.trim().split(/\s+/).slice(0, 2).map((x) => x[0]).join("").toUpperCase()}</span><i /></div>
        <div className="dashboard-profile-copy"><strong>{user.fullName}</strong><small>Bienvenue sur votre espace<br />{company.name}</small></div>
        <button type="button" className="dashboard-profile-switch" onClick={() => setMoreOpen((v) => !v)} aria-label="Afficher les options">⌄</button>
        <div className="dashboard-profile-actions">
          <button type="button" onClick={() => setNotificationsOpen((v) => !v)} aria-label="Notifications"><Icon name="bell" size={25} /></button>
          <button type="button" onClick={() => router.push("/administration")} aria-label="Paramètres"><Icon name="settings" size={27} /></button>
        </div>
      </div>
      {moreOpen && <div className="dashboard-popover dashboard-more-menu"><strong>Accès rapides</strong>{permissions.includes("sales.read") && <button onClick={() => router.push("/clients")}>Clients</button>}{permissions.includes("purchases.read") && <button onClick={() => router.push("/fournisseurs")}>Fournisseurs</button>}{permissions.includes("purchases.write") && <button onClick={() => router.push("/achats")}>Bon d’entrée / Achats</button>}{permissions.includes("stock.write") && <button onClick={() => router.push("/stocks")}>Bon de sortie / Stock</button>}{permissions.includes("users.manage") && <button onClick={() => router.push("/administration")}>Paramètres</button>}<button onClick={() => void logout()} disabled={loggingOut}>{loggingOut?"Déconnexion…":"Déconnexion"}</button></div>}
      {notificationsOpen && <div className="dashboard-popover dashboard-notice"><strong>Notifications</strong><span>Aucune nouvelle notification système.</span><button onClick={() => setNotificationsOpen(false)}>Fermer</button></div>}
    </section>

    <section className="dashboard-revenue" aria-label="Chiffre d'affaires">
      <article className="revenue-card revenue-purple"><span><Icon name="calculator" size={26} /></span><small>Ventes Journalières</small><strong>{summary ? money(summary.metrics.revenueToday, company.currency) : "—"}</strong><b>↑ Activité du jour</b><Sparkline tone="purple" /></article>
      <article className="revenue-card revenue-orange"><span><Icon name="calculator" size={26} /></span><small>Ventes Mensuelles</small><strong>{summary ? money(summary.metrics.revenueMonth, company.currency) : "—"}</strong><b>↑ Depuis le début du mois</b><Sparkline tone="orange" /></article>
      <article className="revenue-card revenue-green"><span><Icon name="calculator" size={26} /></span><small>Ventes Annuelles</small><strong>{summary ? money(summary.metrics.revenueYear, company.currency) : "—"}</strong><b>↑ Depuis janvier</b><Sparkline tone="green" /></article>
    </section>
    {summaryError && <p className="dashboard-live-error">{summaryError}</p>}

    <section className="dashboard-module-grid" aria-label="Modules de gestion">
      {allowed.map((m) => m.available
        ? <Link key={m.label} href={m.href} className={"dashboard-module dashboard-module--" + m.tone}><span><Icon name={m.icon} size={48} /></span><strong>{m.label}</strong></Link>
        : <article key={m.label} className={"dashboard-module dashboard-module--" + m.tone + " dashboard-module--locked"} title="Module en cours de développement"><span><Icon name={m.icon} size={48} /></span><strong>{m.label}</strong></article>)}
    </section>

    <section id="dashboard-activity" className="dashboard-activity">
      <header><div><span><Icon name="clock" size={25} /></span><strong>Activités récentes</strong></div><button type="button" className="dashboard-activity-all" onClick={() => setShowAllActivities((value) => !value)}>{showAllActivities ? "Voir moins" : "Voir tout"} <b>{showAllActivities ? "↑" : "→"}</b></button></header>
      {recent.length ? (showAllActivities ? recent : recent.slice(0, 4)).map((a) => <article key={a.id} className="dashboard-activity-row" >
        <span className={"activity-icon activity-icon--" + a.kind}><Icon name={a.kind === "sale" ? "cart" : "box"} size={31} /></span>
        <div><strong>{a.title}</strong><small>{a.detail}</small></div><b className={a.kind === "sale" ? "activity-value-sale" : "activity-value-stock"}>{a.value}</b>
      </article>) : <p className="dashboard-activity-empty">{summary ? "Aucune activité commerciale enregistrée pour le moment." : "Chargement des activités…"}</p>}
    </section>

    <section className="dashboard-extra-metrics"><span>{summary?.metrics.productsCount ?? "—"} produits</span><span>{summary?.metrics.lowStockCount ?? "—"} alertes de stock</span><span className={online ? "online" : "offline"}>{online ? "En ligne" : "Hors connexion"}</span></section>

    <nav className="dashboard-bottom-nav" aria-label="Navigation principale">
      <Link className="active" href="/accueil"><span><Icon name="home" size={27} /></span>Accueil</Link>
      {permissions.includes("sales.read") && <Link href="/ventes"><span><Icon name="book" size={27} /></span>Ventes</Link>}
      {permissions.includes("sales.read") && <Link href="/scanner"><span><Icon name="scan" size={27} /></span>QR code</Link>}
      {permissions.includes("sales.write") && <Link href="/ventes/nouvelle" className="dashboard-scan" aria-label="Nouvelle vente"><span>＋</span></Link>}
      {permissions.includes("stock.read") && <Link href="/stocks"><span><Icon name="boxes" size={29} /></span>Stock</Link>}
      <button type="button" onClick={() => setMoreOpen((v) => !v)}><span><Icon name="more" size={27} /></span>Plus</button>
    </nav>
    <footer className="dashboard-footer">Built with DSQUARE Technologies _ DTECH by Musagara Daniel<br />Copyright © 2027</footer>
  </main>;
}
