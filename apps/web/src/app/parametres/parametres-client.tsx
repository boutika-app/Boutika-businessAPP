"use client";

import Link from "next/link";
import { useState } from "react";
import AccountClient from "../compte/account-client";
import CompanySettings from "../administration/company-settings";
import UsersManagement from "../administration/users-management";
import RolesManagement from "../administration/roles-management";

type LicenseInfo = { status: string; createdAt: string; activatedAt: string | null; expiresAt: string | null; maxDevices: number };
const date = (value: string | null) => value ? new Date(value).toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" }) : "Sans échéance définie";

export default function ParametresClient({ permissions, license }: { permissions: string[]; license: LicenseInfo | null }) {
  const canManageUsers = permissions.includes("users.manage");
  const canManageCompany = permissions.includes("settings.manage");
  const [section, setSection] = useState<"account" | "users" | "company" | "license">("account");
  const tabs = [
    { id: "account" as const, label: "Mon compte", description: "Profil et sécurité personnels", icon: "♙", visible: true },
    { id: "users" as const, label: "Comptes utilisateurs", description: "Ajouter, suspendre et gérer les accès", icon: "♧", visible: canManageUsers },
    { id: "company" as const, label: "Entreprise", description: "Identité, coordonnées et documents", icon: "⌂", visible: canManageCompany },
    { id: "license" as const, label: "Licence", description: "État et période de validité", icon: "◇", visible: true },
  ].filter(tab => tab.visible);
  const statusLabel = license?.status === "ACTIVE" ? "Active" : license?.status === "SUSPENDED" ? "Suspendue" : license?.status === "EXPIRED" ? "Expirée" : license?.status === "REVOKED" ? "Révoquée" : license?.status || "Indisponible";
  return <main className="settings-hub">
    <header className="settings-hub__header"><Link href="/accueil">← Retour à l’accueil</Link><p>ESPACE ENTREPRISE</p><h1>Paramètres</h1><span>Configurez votre compte et les informations de votre entreprise.</span></header>
    <div className="settings-hub__layout">
      <nav className="settings-hub__nav" aria-label="Rubriques des paramètres">{tabs.map(tab => <button key={tab.id} type="button" className={section === tab.id ? "is-active" : ""} onClick={() => setSection(tab.id)}><span>{tab.icon}</span><span><strong>{tab.label}</strong><small>{tab.description}</small></span><b>›</b></button>)}</nav>
      <section className="settings-hub__content">
        {section === "account" ? <><div className="settings-hub__title"><h2>Mon compte</h2><p>Chaque utilisateur peut modifier uniquement ses propres informations personnelles.</p></div><AccountClient/></> : null}
        {section === "users" && canManageUsers ? <><div className="settings-hub__title"><h2>Comptes utilisateurs</h2><p>Cette gestion est réservée aux comptes disposant de la permission correspondante.</p></div><UsersManagement/><div className="settings-hub__title"><h2>Rôles et permissions</h2><p>Attribuez à chaque compte uniquement les autorisations nécessaires à son travail.</p></div><RolesManagement/></> : null}
        {section === "company" && canManageCompany ? <><div className="settings-hub__title"><h2>Configuration de l’entreprise</h2><p>Modifiez l’identité, les coordonnées et les documents de l’entreprise.</p></div><CompanySettings/></> : null}
        {section === "license" ? <><div className="settings-hub__title"><h2>Licence de l’entreprise</h2><p>Consultation des informations de validité. La gestion administrative de la licence reste réservée à l’espace Créateur.</p></div><div className="settings-license-card"><div className="settings-license-card__head"><span>LICENCE BOUTIKä</span><strong>{statusLabel}</strong></div>{license ? <dl><div><dt>Émise le</dt><dd>{date(license.createdAt)}</dd></div><div><dt>Activée le</dt><dd>{date(license.activatedAt)}</dd></div><div><dt>Valable jusqu’au</dt><dd>{date(license.expiresAt)}</dd></div><div><dt>Appareils autorisés</dt><dd>{license.maxDevices}</dd></div></dl> : <p>Aucune licence associée n’a été trouvée pour cette entreprise.</p>}<small>La clé complète n’est pas affichée afin de protéger la licence.</small></div></> : null}
      </section>
    </div>
  </main>;
}
