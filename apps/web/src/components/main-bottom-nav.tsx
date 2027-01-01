"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type SessionInfo = { authenticated?: boolean; permissions?: string[] };
type MenuItem = { label: string; href: string; permission?: string };
const moreItems: MenuItem[] = [
  { label: "Scanner QR code", href: "/scanner", permission: "sales.read" },
  { label: "Stock", href: "/stocks", permission: "stock.read" },
  { label: "Rapports", href: "/rapports", permission: "reports.read" },
  { label: "Comptabilité", href: "/comptabilite", permission: "reports.read" },
  { label: "Grand livre", href: "/comptabilite/grand-livre", permission: "reports.read" },
  { label: "Bon d’entrée · Achats", href: "/achats", permission: "purchases.read" },
  { label: "Bon de sortie · Réquisitions", href: "/requisitions", permission: "requisitions.read" },
  { label: "Bons de commande", href: "/bons-commande", permission: "purchases.read" },
  { label: "Comptes fournisseurs", href: "/achats/fournisseurs", permission: "purchases.read" },
  { label: "Factures clients", href: "/factures", permission: "sales.read" },
  { label: "Factures pro forma", href: "/proformas", permission: "sales.read" },
  { label: "Notifications", href: "/notifications" },
  { label: "Journal des ventes", href: "/ventes", permission: "sales.read" },
  { label: "Comptes et paramètres", href: "/parametres" },
  { label: "Mon compte", href: "/compte" },
  { label: "Aide", href: "/aide" },
  { label: "Conditions d’utilisation", href: "/conditions" },
  { label: "Clients", href: "/clients", permission: "sales.read" },
  { label: "Fournisseurs", href: "/fournisseurs", permission: "purchases.read" },
  { label: "Gestion de caisse", href: "/caisse", permission: "cash.read" },
];

function NavIcon({ name }: { name: "home" | "receipt" | "plus" | "boxes" | "more" | "qr" | "profile" }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}>
    {name === "home" && <><path d="m3 10 9-7 9 7"/><path d="M5 9v11h14V9M9 20v-6h6v6"/></>}
    {name === "receipt" && <><path d="M5 3h14v18l-3-2-4 2-4-2-3 2z"/><path d="M8 8h8M8 12h8M8 16h4"/></>}
    {name === "plus" && <><path d="M12 5v14M5 12h14"/></>}
    {name === "boxes" && <><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 8 9 5 9-5M3 8v9l9 5 9-5V8M12 13v9"/></>}
    {name === "more" && <><circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/></>}
    {name === "profile" && <><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></>}
    {name === "qr" && <><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><path d="M8 8h3v3H8zM14 8h2v2h-2zM8 14h2v2H8zM14 14h3v3h-3z"/></>}
  </svg>;
}

export function MainBottomNav() {
  const pathname = usePathname();
  const [permissions, setPermissions] = useState<string[]>([]);
  const [permissionsLoaded, setPermissionsLoaded] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" }).then(async response => {
      if (!response.ok) return null;
      return await response.json() as SessionInfo;
    }).then(session => {
      if (active) setPermissions(session?.authenticated ? session.permissions || [] : []);
    }).catch(() => { if (active) setPermissions([]); }).finally(() => { if (active) setPermissionsLoaded(true); });
    return () => { active = false; };
  }, []);
  useEffect(() => { setMoreOpen(false); }, [pathname]);
  const appRoutes = ["/accueil", "/ventes", "/produits", "/stocks", "/rapports", "/comptabilite", "/achats", "/requisitions", "/factures", "/clients", "/fournisseurs", "/caisse", "/scanner", "/proformas", "/bons-commande", "/compte", "/notifications", "/parametres", "/aide", "/conditions"];
  if (!appRoutes.some(route => pathname === route || pathname.startsWith(route + "/"))) return null;
  const canSell = permissions?.includes("sales.write") ?? false;
  const links = [
    { key: "home", label: "Accueil", href: "/accueil", icon: "home" as const, active: pathname === "/accueil" },
    { key: "products", label: "Produits", href: "/produits", icon: "boxes" as const, active: pathname === "/produits" || pathname.startsWith("/produits/") },
    { key: "sales", label: "Vente", href: "/ventes/nouvelle", icon: "plus" as const, active: pathname === "/ventes" || pathname.startsWith("/ventes/"), disabled: !canSell },
    { key: "profile", label: "Profil", href: "/compte", icon: "profile" as const, active: pathname === "/compte" || pathname.startsWith("/compte/") },
  ];
  const availableMore = moreItems.filter(item => !item.permission || permissions.includes(item.permission));
  const moreActive = moreItems.some(item => pathname === item.href || pathname.startsWith(item.href + "/"));
  return <>
    {moreOpen && <><button className="boutika-more-backdrop" aria-label="Fermer le menu Plus" onClick={() => setMoreOpen(false)} /><section className="boutika-more-sheet" aria-label="Autres rubriques">
      <header><strong>Plus de fonctionnalités</strong><button type="button" onClick={() => setMoreOpen(false)} aria-label="Fermer">×</button></header>
      <div className="boutika-more-grid">{!permissionsLoaded ? <p className="boutika-more-loading" role="status">Chargement des accès et des rubriques…</p> : availableMore.map(item => <Link key={item.href} href={item.href} className={pathname === item.href || pathname.startsWith(item.href + "/") ? "is-active" : ""}><span>{item.href === "/scanner" ? <NavIcon name="qr"/> : item.href === "/compte" ? "👤" : item.href === "/notifications" ? "♢" : item.href === "/proformas" ? "PF" : item.label.slice(0,1)}</span>{item.label}</Link>)}<button type="button" className="boutika-more-logout" onClick={async()=>{try{const response=await fetch("/api/auth/logout",{method:"POST",headers:{"Content-Type":"application/json"}});if(!response.ok)throw new Error("Déconnexion impossible.");window.location.assign("/connexion");}catch{window.location.assign("/connexion?logout=error");}}}><span>↪</span>Déconnexion</button></div>
    </section></>}
    <nav className="boutika-main-bottom-nav" aria-label="Navigation principale">
      <Link href={links[0].href} className={links[0].active ? "is-active" : ""} aria-current={links[0].active ? "page" : undefined}><NavIcon name="home"/><small>Accueil</small></Link>
      <Link href={links[1].href} className={links[1].active ? "is-active" : ""} aria-current={links[1].active ? "page" : undefined}><NavIcon name="boxes"/><small>Produits</small></Link>
      <Link href={links[2].href} className="boutika-nav-create" aria-label="Vente" aria-disabled={!canSell && permissionsLoaded} tabIndex={canSell || !permissionsLoaded ? 0 : -1}><span><NavIcon name="plus"/></span><small>Vente</small></Link>
      <Link href={links[3].href} className={links[3].active ? "is-active" : ""} aria-current={links[3].active ? "page" : undefined}><NavIcon name="profile"/><small>Profil</small></Link>
      <button type="button" className={moreActive || moreOpen ? "is-active" : ""} aria-expanded={moreOpen} onClick={() => setMoreOpen(value => !value)}><NavIcon name="more"/><small>Plus</small></button>
    </nav>
  </>;
}
