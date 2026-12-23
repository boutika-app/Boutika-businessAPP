"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Company = { id: string; name: string; logoUrl: string | null };
type User = { id: string; fullName: string; username: string };
const tiles = [
  { icon: "▦", label: "Tableau de bord", description: "Vue d'ensemble de votre activité", href: "/accueil", available: true },
  { icon: "▤", label: "Produits", description: "Aperçu de conception — données de démonstration", href: "/apercu/quincaillerie", available: true },
  { icon: "▥", label: "Stocks", description: "Module en préparation", href: "", available: false },
  { icon: "▣", label: "Ventes / Caisse", description: "Module en préparation", href: "", available: false },
  { icon: "▧", label: "Achats", description: "Module en préparation", href: "", available: false },
  { icon: "▨", label: "Facturation", description: "Module en préparation", href: "", available: false },
  { icon: "◷", label: "Rapports", description: "Module en préparation", href: "", available: false },
  { icon: "⚙", label: "Administration", description: "Paramètres et infrastructure", href: "/administration", available: true },
] as const;

export default function DashboardClient({ company, user }: { company: Company; user: User }) {
  const router = useRouter();
  const [online, setOnline] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);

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
          {tiles.map((tile, index) => tile.available ? (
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
          <h2 className="home-section-title">Accès rapides</h2>
          <div className="home-tiles">
            {tiles.map(tile => tile.available ? (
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
