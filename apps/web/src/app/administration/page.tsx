"use client";

import Link from "next/link";
import { useState } from "react";

const providers = [
  { name: "Vercel", role: "Hébergement de l'application et déploiements", detail: "Projet boutika-businessapp", status: "Préconfiguré", icon: "▲", endpoint: "dtech-boutika.vercel.app" },
  { name: "Neon PostgreSQL", role: "Base de données transactionnelle", detail: "Projet boutika-production · PostgreSQL 17", status: "Connecté", icon: "◉", endpoint: "aws-eu-central-1" },
  { name: "GitHub", role: "Code source et fichiers versionnés", detail: "boutika-app/Boutika-businessAPP", status: "Préconfiguré", icon: "⌘", endpoint: "Branche principale + branches de travail" },
  { name: "Domaine", role: "Adresse publique de l'application", detail: "Domaine Vercel actuel", status: "À vérifier", icon: "◎", endpoint: "dtech-boutika.vercel.app" }
];

export default function AdministrationPage() {
  const [section, setSection] = useState("infrastructure");
  return (
    <main className="admin-console">
      <aside className="admin-sidebar">
        <Link href="/accueil" className="admin-logo">BOUTIK<span>ä</span></Link>
        <p className="admin-nav-label">CENTRE D’ADMINISTRATION</p>
        <nav className="admin-nav">
          <a href="#overview" className={section === "overview" ? "active" : ""} onClick={() => setSection("overview")}><span>▦</span> Vue générale</a>
          <a href="#licences" onClick={() => setSection("licences")}><span>⌑</span> Licences</a>
          <a href="#documents" onClick={() => setSection("documents")}><span>▤</span> Documents PDF</a>
          <a href="#infrastructure" className={section === "infrastructure" ? "active" : ""} onClick={() => setSection("infrastructure")}><span>▣</span> Infrastructure & serveurs</a>
          <a href="#database" onClick={() => setSection("database")}><span>◉</span> Bases de données</a>
          <a href="#migration" onClick={() => setSection("migration")}><span>⇄</span> Migration</a>
          <a href="#devices" onClick={() => setSection("devices")}><span>▧</span> Appareils & synchronisation</a>
          <a href="#audit" onClick={() => setSection("audit")}><span>◷</span> Journal d’audit</a>
        </nav>
        <div className="admin-sidebar-foot">Built with DSQUARE Technologies _ DTECH  by Musagara Daniel<br/>Copyright © 2027</div>
      </aside>
      <section className="admin-main">
        <header className="admin-topbar"><strong>Administration système</strong><Link href="/accueil">Retour à l’application →</Link></header>
        <div className="admin-content">
          <p className="admin-kicker">PILOTAGE DE L’INFRASTRUCTURE</p>
          <h1>Infrastructure & serveurs</h1>
          <p className="admin-lead">Gérez les fournisseurs de BOUTIKä, préparez vos migrations et contrôlez la continuité de service sans rendre l’application dépendante d’un hébergeur unique.</p>
          <div className="admin-overview">
            <article><small>Fournisseurs configurés</small><strong>3 / 3</strong><em>Socle initial renseigné</em></article>
            <article><small>Base de données</small><strong>PostgreSQL 17</strong><em>Neon · Europe centrale</em></article>
            <article><small>Mode d’exploitation</small><strong>Offline-First</strong><em>Activation licence en ligne obligatoire</em></article>
          </div>
          <h2 className="admin-section-title">Fournisseurs actuellement configurés</h2>
          <div className="infrastructure-grid">
            {providers.map((provider) => <article className="infrastructure-card" key={provider.name}>
              <div className="infrastructure-card__head">
                <span className="infrastructure-icon">{provider.icon}</span>
                <div><h3>{provider.name}</h3><p>{provider.role}</p></div>
                <span className="infrastructure-state">{provider.status}</span>
              </div>
              <div className="infrastructure-meta"><span>Configuration</span><strong>{provider.detail}</strong></div>
              <div className="infrastructure-meta"><span>Point de référence</span><strong>{provider.endpoint}</strong></div>
              <button className="infrastructure-action" type="button" disabled title="Le connecteur d'administration sera activé après configuration sécurisée des autorisations API">Configurer le connecteur</button>
            </article>)}
          </div>
          <div className="admin-notice"><strong>Protection des migrations.</strong> Les clés API et mots de passe ne seront jamais stockés dans les paramètres publics. Avant tout basculement, BOUTIKä devra tester les accès, créer une sauvegarde vérifiée, contrôler les données transférées et proposer un retour arrière.</div>
          <h2 className="admin-section-title">Opérations d’administration</h2>
          <div className="admin-shortcuts">
            <a href="#licences"><span>⌑</span>Gestion des licences</a>
            <a href="#documents"><span>▤</span>Vérifier les PDF</a>
            <a href="#database"><span>◉</span>Sauvegarder la base</a>
            <a href="#migration"><span>⇄</span>Préparer une migration</a>
          </div>
          <p className="admin-lead" style={{marginTop:24}}>Cette interface présente la configuration de référence. Les commandes de modification et de migration restent volontairement verrouillées tant que leurs connecteurs API, secrets et contrôles serveur ne sont pas installés.</p>
        </div>
      </section>
    </main>
  );
}
