"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type SessionInfo = { authenticated?: boolean; permissions?: string[] };
const items = [
  { label: "Accueil", href: "/accueil", key: "home", permission: null, glyph: "⌂" },
  { label: "Ventes", href: "/ventes", key: "sales", permission: "sales.read", glyph: "▣" },
  { label: "Produits", href: "/produits", key: "products", permission: "products.read", glyph: "◇" },
  { label: "Stock", href: "/stocks", key: "stock", permission: "stock.read", glyph: "▦" },
  { label: "Plus", href: "/rapports", key: "more", permission: null, glyph: "•••" },
] as const;

export function MainBottomNav() {
  const pathname = usePathname();
  const [permissions, setPermissions] = useState<string[] | null>(null);
  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" }).then(async response => {
      if (!response.ok) return null;
      return await response.json() as SessionInfo;
    }).then(session => {
      if (active && session?.authenticated) setPermissions(session.permissions || []);
    }).catch(() => { if (active) setPermissions(null); });
    return () => { active = false; };
  }, []);
  if (!permissions) return null;
  const visible = items.filter(item => !item.permission || permissions.includes(item.permission));
  const moreHref = permissions.includes("reports.read") ? "/rapports" : permissions.includes("users.manage") ? "/administration" : "/accueil#dashboard-activity";
  return <nav className="boutika-main-bottom-nav" aria-label="Navigation principale">
    {visible.map(item => {
      const href = item.key === "more" ? moreHref : item.href;
      const active = item.key === "home" ? pathname === "/accueil" : item.key === "more" ? ["/rapports", "/administration", "/comptabilite", "/achats", "/clients", "/fournisseurs", "/requisitions", "/factures", "/caisse"].includes(pathname) : pathname === item.href || pathname.startsWith(item.href + "/");
      return <Link key={item.key} href={href} className={active ? "is-active" : ""} aria-current={active ? "page" : undefined}>
        <span aria-hidden="true">{item.glyph}</span><small>{item.label}</small>
      </Link>;
    })}
  </nav>;
}
