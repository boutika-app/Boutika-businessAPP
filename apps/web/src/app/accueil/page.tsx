"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const tiles = [
  ["▦", "Tableau de bord", "Vue d'ensemble de votre activité", "/accueil"],
  ["▤", "Produits", "Catalogue et articles", "/apercu/quincaillerie"],
  ["▥", "Stocks", "Entrées, sorties et inventaire", "/accueil?module=stocks"],
  ["▣", "Ventes / Caisse", "Encaissements et ventes", "/accueil?module=ventes"],
  ["▧", "Achats", "Approvisionnements fournisseurs", "/accueil?module=achats"],
  ["▨", "Facturation", "Factures et règlements", "/accueil?module=facturation"],
  ["◷", "Rapports", "Analyse de vos performances", "/accueil?module=rapports"],
  ["⚙", "Administration", "Entreprise, utilisateurs et serveurs", "/administration"]
] as const;

export default function HomePage() {
  const [company, setCompany] = useState("Votre entreprise");
  const [online, setOnline] = useState(true);
  const [moduleMessage, setModuleMessage] = useState("");

  useEffect(() => {
    try {
      const stored = JSON.parse(sessionStorage.getItem("boutika_company") || "{}");
      if (stored.name) setCompany(stored.name);
    } catch {}
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    const moduleName = new URLSearchParams(window.location.search).get("module");
    if (moduleName) setModuleMessage("Le module " + moduleName + " sera présenté dans un prochain jalon de développement.");
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  return (
    <main className="home-screen">
      <aside className="home-sidebar">
        <Link href="/accueil" className="home-brand">BOUTIK<span>ä</span></Link>
        <p>ESPACE DE GESTION</p>
        <nav>
          {tiles.map(([icon, label, , href], index) => <Link key={label} href={href} className={index === 0 ? "active" : ""}><span>{icon}</span>{label}</Link>)}
        </nav>
        <div className="home-sidebar-foot">Built with DSQUARE Technologies _ DTECH  by Musagara Daniel</div>
      </aside>
      <section className="home-main">
        <header className="home-topbar">
          <span>Tableau de bord</span>
          <div className="home-topbar__right">
            <span className="connection-pill"><i />{online ? "En ligne" : "Hors connexion"}</span>
            <Link href="/connexion">Déconnexion</Link>
          </div>
        </header>
        <div className="home-content">
          <p className="home-kicker">VOTRE ESPACE PROFESSIONNEL</p>
          <h1>Bonjour et bienvenue</h1>
          <p className="home-subtitle">{company} — votre activité, en un seul endroit.</p>
          <div className="home-welcome">
            <div><small>ESPACE OPÉRATIONNEL</small><h2>Votre gestion commence ici.</h2><p>Retrouvez les outils essentiels pour piloter votre commerce au quotidien.</p></div>
            <span className="home-welcome-mark">Bä</span>
          </div>
          {moduleMessage && <p className="home-module-notice" role="status">{moduleMessage}</p>}
          <h2 className="home-section-title">Accès rapides</h2>
          <div className="home-tiles">
            {tiles.map(([icon, label, desc, href]) => <Link key={label} href={href} className="home-tile"><span>{icon}</span><strong>{label}</strong><small>{desc}</small><b>→</b></Link>)}
          </div>
        </div>
        <footer className="home-footer"><span>Built with DSQUARE Technologies _ DTECH  by Musagara Daniel</span><span>Copyright © 2027</span></footer>
      </section>
    </main>
  );
}
