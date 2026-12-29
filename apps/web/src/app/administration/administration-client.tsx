"use client";

import Link from "next/link";
import { useState } from "react";
import UsersManagement from "./users-management";
import RolesManagement from "./roles-management";
import CompanySettings from "./company-settings";

const sections = [
  ["overview", "Vue générale", "▦"],
  ["company", "Entreprise", "⌂"],
  ["users", "Comptes", "♙"],
  ["roles", "Rôles & permissions", "⚑"],
  ["licences", "Licences", "⌑"],
  ["documents", "Documents PDF", "▤"],
  ["infrastructure", "Infrastructure & serveurs", "▣"],
  ["database", "Bases de données", "◉"],
  ["migration", "Migration", "⇄"],
  ["devices", "Appareils & synchronisation", "▧"],
  ["audit", "Journal d’audit", "◷"],
] as const;

const providers = [
  { name: "Vercel", role: "Hébergement de l'application et déploiements", detail: "Projet boutika-businessapp", status: "Référence définie", icon: "▲", endpoint: "dtech-boutika.vercel.app" },
  { name: "Neon PostgreSQL", role: "Base de données transactionnelle", detail: "Projet boutika-production · PostgreSQL 17", status: "Référence définie", icon: "◉", endpoint: "aws-eu-central-1" },
  { name: "GitHub", role: "Code source et fichiers versionnés", detail: "boutika-app/Boutika-businessAPP", status: "Référence définie", icon: "⌘", endpoint: "Branche de développement + branche de production" },
  { name: "Domaine", role: "Adresse publique de l'application", detail: "Domaine Vercel actuel", status: "À vérifier", icon: "◎", endpoint: "dtech-boutika.vercel.app" },
];

const placeholders: Record<string, { title: string; description: string }> = {
  users: { title: "Comptes utilisateurs", description: "Créez des comptes et gérez leurs accès à cette entreprise." },
  roles: { title: "Rôles & permissions", description: "Définissez les droits de chaque profil et attribuez-les aux utilisateurs." },
  overview: { title: "Vue générale", description: "Les indicateurs de santé et les opérations réelles seront affichés lorsque les connecteurs de supervision seront activés." },
  company: { title: "Configuration de l’entreprise", description: "Modifiez l’identité, les coordonnées et la devise principale de votre entreprise." },
  licences: { title: "Gestion des licences", description: "L'émission initiale existe dans l'espace Créateur. La consultation, la révocation, la suspension et l'historique administrateur restent à raccorder." },
  documents: { title: "Documents PDF", description: "Le stockage, la génération, l'archivage et le contrôle des documents seront ajoutés dans un prochain jalon." },
  database: { title: "Bases de données", description: "La base Preview et la base Production sont séparées. Les opérations de sauvegarde, restauration et contrôle de schéma ne sont pas encore pilotables depuis cette interface." },
  migration: { title: "Migration", description: "Aucune migration d'infrastructure ne sera lancée depuis cet écran avant la sauvegarde, la validation de destination et le plan de retour arrière." },
  devices: { title: "Appareils & synchronisation", description: "Les tables et la file locale existent. L'API de synchronisation, la résolution de conflits et la révocation des appareils restent à finaliser." },
  audit: { title: "Journal d’audit", description: "La table d'audit est créée. La consultation filtrée et l'export sécurisé restent à construire." },
};

export default function AdministrationClient({ permissions }: { permissions: string[] }) {
  const availableSections = sections.filter(([id]) => {
    if (["users", "roles"].includes(id)) return permissions.includes("users.manage");
    if (id === "company") return permissions.includes("settings.manage");
    if (id === "infrastructure" || ["licences","documents","database","migration","devices","audit"].includes(id)) return permissions.includes("infrastructure.manage");
    return true;
  });
  const initialSection = "overview";
  const [section, setSection] = useState(initialSection);
  const isOverview = section === "overview";
  const isInfrastructure = section === "infrastructure";
  const isUsers = section === "users";
  const isRoles = section === "roles";
  const isCompany = section === "company";
  const placeholder = placeholders[section];

  return (
    <main className="admin-console">
      <aside className="admin-sidebar">
        <Link href="/accueil" className="admin-logo">BOUTIK<span>ä</span></Link>
        <p className="admin-nav-label">CENTRE D’ADMINISTRATION</p>
        <nav className="admin-nav" aria-label="Sections d'administration">
          {availableSections.map(([id, label, icon]) => (
            <button key={id} type="button" className={section === id ? "active" : ""} aria-current={section === id ? "page" : undefined} onClick={() => setSection(id)}>
              <span>{icon}</span>{label}
            </button>
          ))}
        </nav>
        <div className="admin-sidebar-foot">Built with DSQUARE Technologies _ DTECH  by Musagara Daniel<br/>Copyright © 2027</div>
      </aside>
      <section className="admin-main">
        <header className="admin-topbar"><strong>Administration système</strong><Link href="/accueil">Retour à l’application →</Link></header>
        <div className="admin-content">
          <p className="admin-kicker">PILOTAGE DE L’INFRASTRUCTURE</p>
          <h1>{isInfrastructure ? "Infrastructure & serveurs" : placeholder?.title}</h1>
          <p className="admin-lead">{isInfrastructure ? "Gérez les fournisseurs de BOUTIKä, préparez vos migrations et contrôlez la continuité de service sans rendre l’application dépendante d’un hébergeur unique." : placeholder?.description}</p>

          {isOverview ? (
            <div className="admin-section-grid" aria-label="Accès rapides à l’administration">
              {availableSections.filter(([id]) => id !== "overview").map(([id, label, icon]) => (
                <button key={id} type="button" className="admin-section-card" onClick={() => setSection(id)}>
                  <span aria-hidden="true">{icon}</span><strong>{label}</strong><small>Ouvrir le module</small><b aria-hidden="true">→</b>
                </button>
              ))}
            </div>
          ) : null}

          {isUsers ? <UsersManagement /> : null}
          {isRoles ? <RolesManagement /> : null}
          {isCompany ? <CompanySettings /> : null}

          {!isOverview && !isUsers && !isRoles && !isCompany && isInfrastructure ? (
            <>
              <div className="admin-overview">
                <article><small>Références renseignées</small><strong>3 / 4</strong><em>Pas encore de test API en direct</em></article>
                <article><small>Base de données</small><strong>PostgreSQL 17</strong><em>Référence Neon · Europe centrale</em></article>
                <article><small>Mode d’exploitation</small><strong>Offline-First</strong><em>Activation initiale en ligne obligatoire</em></article>
              </div>
              <h2 className="admin-section-title">Fournisseurs référencés</h2>
              <div className="infrastructure-grid">
                {providers.map(provider => (
                  <article className="infrastructure-card" key={provider.name}>
                    <div className="infrastructure-card__head">
                      <span className="infrastructure-icon">{provider.icon}</span>
                      <div><h3>{provider.name}</h3><p>{provider.role}</p></div>
                      <span className="infrastructure-state infrastructure-state--neutral">{provider.status}</span>
                    </div>
                    <div className="infrastructure-meta"><span>Configuration</span><strong>{provider.detail}</strong></div>
                    <div className="infrastructure-meta"><span>Point de référence</span><strong>{provider.endpoint}</strong></div>
                    <button className="infrastructure-action" type="button" disabled title="Connecteur API non activé">Connecteur non activé</button>
                  </article>
                ))}
              </div>
              <div className="admin-notice"><strong>Protection des migrations.</strong> Les clés API et mots de passe ne seront jamais stockés dans les paramètres publics. Avant tout basculement, BOUTIKä devra tester les accès, créer une sauvegarde vérifiée, contrôler les données transférées et proposer un retour arrière.</div>
            </>
          ) : !isOverview && !isUsers && !isRoles && !isCompany ? (
            <section className="admin-placeholder">
              <span aria-hidden="true">◷</span>
              <h2>Section en cours de consolidation</h2>
              <p>{placeholder?.description}</p>
              <small>Cette section ne lance actuellement aucune opération sur les données ou l’infrastructure.</small>
            </section>
          ) : null}
        </div>
      </section>
    </main>
  );
}
