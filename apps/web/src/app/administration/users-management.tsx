"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";

type ManagedUser = {
  id: string;
  fullName: string;
  username: string;
  status: "ACTIVE" | "SUSPENDED" | "INVITED";
  createdAt: string;
  avatarUrl?: string | null;
  roles: string[];
};
type ManagedRole = { id: string; name: string; description: string | null; permissions: string[]; usersCount: number; system: boolean };

const roleTone = (name: string) => {
  const value = name.toLowerCase();
  if (value.includes("admin")) return "admin";
  if (value.includes("gestion")) return "manager";
  if (value.includes("vende")) return "seller";
  if (value.includes("caiss")) return "cashier";
  if (value.includes("magasin")) return "stock";
  return "custom";
};

export default function UsersManagement() {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [roles, setRoles] = useState<ManagedRole[]>([]);
  const [query, setQuery] = useState("");
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [resetUserId, setResetUserId] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [menuUserId, setMenuUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadUsers = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [userResponse, roleResponse] = await Promise.all([
        fetch("/api/admin/users", { cache: "no-store" }),
        fetch("/api/admin/roles", { cache: "no-store" }),
      ]);
      const userResult = await userResponse.json();
      const roleResult = await roleResponse.json();
      if (!userResponse.ok) throw new Error(userResult.error || "Chargement des comptes impossible.");
      setUsers(userResult.users as ManagedUser[]);
      if (roleResponse.ok) setRoles((roleResult.roles || []) as ManagedRole[]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Chargement des comptes impossible.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void loadUsers(); }, [loadUsers]);

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/users", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, username, password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Création du compte impossible.");
      setFullName(""); setUsername(""); setPassword(""); setShowCreate(false);
      setNotice("Compte utilisateur créé. Attribuez-lui ensuite le rôle approprié dans Rôles & permissions.");
      await loadUsers();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Création du compte impossible."); }
    finally { setBusy(false); }
  }

  async function changeStatus(user: ManagedUser) {
    const status = user.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    setBusy(true); setError(""); setNotice(""); setMenuUserId(null);
    try {
      const response = await fetch("/api/admin/users", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, status }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Modification impossible.");
      setNotice(status === "ACTIVE" ? "Compte réactivé." : "Compte suspendu et sessions révoquées.");
      await loadUsers();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Modification impossible."); }
    finally { setBusy(false); }
  }

  async function deleteUser(user: ManagedUser) {
    if (!window.confirm("Supprimer définitivement le compte de " + user.fullName + " ? Les opérations historiques empêchent la suppression lorsqu’elles doivent être conservées.")) return;
    setBusy(true); setError(""); setNotice(""); setMenuUserId(null);
    try {
      const response = await fetch("/api/admin/users", {
        method: "DELETE", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Suppression impossible.");
      setNotice("Compte utilisateur supprimé.");
      await loadUsers();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Suppression impossible."); }
    finally { setBusy(false); }
  }

  async function resetUserPassword(event: FormEvent<HTMLFormElement>, userId: string) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/users", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, newPassword }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Réinitialisation impossible.");
      setResetUserId(null); setNewPassword("");
      setNotice("Mot de passe réinitialisé ; les anciennes sessions ont été révoquées.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Réinitialisation impossible."); }
    finally { setBusy(false); }
  }

  const visibleUsers = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return users.filter(user => !needle || [user.fullName, user.username, ...user.roles].join(" ").toLowerCase().includes(needle));
  }, [users, query]);
  const activeCount = users.filter(user => user.status === "ACTIVE").length;
  const invitedCount = users.filter(user => user.status === "INVITED").length;
  const suspendedCount = users.filter(user => user.status === "SUSPENDED").length;
  const permissionGroups = [
    { label: "Ventes", keys: ["sales.read", "sales.create"] },
    { label: "Stock", keys: ["stock.read", "stock.manage", "products.read"] },
    { label: "Rapports", keys: ["reports.read"] },
    { label: "Paramètres", keys: ["settings.manage", "users.manage"] },
    { label: "Comptabilité", keys: ["accounting.read", "accounting.manage"] },
  ];

  return (
    <div className="users-management users-reference-layout">
      <div className="users-reference-heading">
        <div><span className="users-reference-eyebrow">GESTION DE L’ÉQUIPE</span><h2>Utilisateurs et permissions</h2><p>Contrôlez les comptes et les droits d’utilisation de votre entreprise.</p></div>
        <button type="button" className="users-refresh" onClick={() => void loadUsers()} disabled={loading}>↻ Actualiser</button>
      </div>

      <section className="users-reference-stats" aria-label="Statistiques utilisateurs">
        <article className="users-stat users-stat--total"><span>♙</span><strong>{users.length}</strong><small>Total utilisateurs</small></article>
        <article className="users-stat users-stat--active"><span>✓</span><strong>{activeCount}</strong><small>Actifs</small></article>
        <article className="users-stat users-stat--pending"><span>◷</span><strong>{invitedCount}</strong><small>En attente</small></article>
        <article className="users-stat users-stat--inactive"><span>×</span><strong>{suspendedCount}</strong><small>Inactifs</small></article>
      </section>

      <div className="users-reference-search"><span aria-hidden="true">⌕</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Rechercher un utilisateur…" aria-label="Rechercher un utilisateur"/><span className="users-search-hint">{visibleUsers.length} résultat(s)</span></div>
      <button type="button" className="users-add-button" onClick={() => setShowCreate(value => !value)}><span>＋</span>{showCreate ? "Fermer le formulaire" : "Ajouter un utilisateur"}</button>

      {showCreate && <section className="users-create-card users-create-card--inline"><div><h3>Créer un compte</h3><p>Le nouveau compte reçoit le rôle standard. Vous pourrez lui attribuer un rôle ensuite.</p></div><form onSubmit={createUser}>
        <label>Nom complet<input value={fullName} onChange={event => setFullName(event.target.value)} required minLength={2} maxLength={120}/></label>
        <label>Identifiant<input value={username} onChange={event => setUsername(event.target.value)} required minLength={3} maxLength={40} autoComplete="off"/></label>
        <label>Mot de passe initial<input type="password" value={password} onChange={event => setPassword(event.target.value)} required minLength={6} maxLength={200} autoComplete="new-password"/></label>
        <button type="submit" disabled={busy}>{busy ? "Création…" : "Créer le compte"}</button>
      </form></section>}

      {error && <p className="users-feedback users-feedback--error" role="alert">{error}</p>}
      {notice && <p className="users-feedback" role="status">{notice}</p>}

      <section className="users-reference-list" aria-label="Liste des utilisateurs">
        {loading ? <p className="users-empty">Chargement des comptes…</p> : visibleUsers.length === 0 ? <p className="users-empty">Aucun utilisateur ne correspond à cette recherche.</p> : visibleUsers.map(user => {
          const roleNames = user.roles.length ? user.roles : ["Sans rôle"];
          const statusLabel = user.status === "ACTIVE" ? "Actif" : user.status === "SUSPENDED" ? "Suspendu" : "Invitation";
          return <article className="users-reference-row" key={user.id}>
            <div className="users-avatar" aria-hidden="true">{user.avatarUrl ? <img src={user.avatarUrl} alt="" loading="lazy" /> : user.fullName.trim().split(/\s+/).slice(0,2).map(part => part[0]).join("").toUpperCase()}</div>
            <div className="users-identity"><strong>{user.fullName}</strong><small>@{user.username}</small><small className="users-created">Créé le {new Date(user.createdAt).toLocaleDateString("fr-FR")}</small></div>
            <div className="users-role-stack">{roleNames.map(role => <span className={"users-role users-role--" + roleTone(role)} key={role}>{role}</span>)}<small>{statusLabel}</small></div>
            <button type="button" className={"users-toggle " + (user.status === "ACTIVE" ? "is-on" : "")} aria-label={user.status === "ACTIVE" ? "Suspendre "+user.fullName : "Activer "+user.fullName} aria-pressed={user.status === "ACTIVE"} disabled={busy || user.status === "INVITED"} onClick={() => void changeStatus(user)}><span/></button>
            <div className="users-more-wrap"><button type="button" className="users-more" aria-label={"Actions pour "+user.fullName} aria-expanded={menuUserId===user.id} onClick={() => setMenuUserId(menuUserId===user.id?null:user.id)}>⋮</button>
              {menuUserId===user.id && <div className="users-action-menu"><button type="button" onClick={() => {setResetUserId(resetUserId===user.id?null:user.id);setNewPassword("");setMenuUserId(null);}}>Réinitialiser le mot de passe</button><button type="button" className="users-delete-action" onClick={() => void deleteUser(user)} disabled={busy}>Supprimer le compte</button><button type="button" onClick={() => void changeStatus(user)} disabled={busy || user.status==="INVITED"}>{user.status==="ACTIVE"?"Suspendre le compte":"Réactiver le compte"}</button><a href="/parametres">Gérer les comptes et les rôles</a></div>}
            </div>
            {resetUserId===user.id && <form className="users-reset-form users-reset-form--row" onSubmit={event => void resetUserPassword(event,user.id)}><label>Nouveau mot de passe<input type="password" value={newPassword} onChange={event=>setNewPassword(event.target.value)} minLength={6} maxLength={200} autoComplete="new-password" required/></label><button type="submit" disabled={busy}>Confirmer</button></form>}
          </article>;
        })}
      </section>

      <section className="users-permissions-panel">
        <header><span>⬡</span><strong>Droits et permissions</strong><small>{roles.length} rôles configurés</small></header>
        <div className="users-permission-shortcuts">{permissionGroups.map(group => {
          const matching = roles.filter(role => role.permissions.some(permission => group.keys.includes(permission)));
          return <article key={group.label}><span>{group.label==="Ventes"?"🛒":group.label==="Stock"?"⬡":group.label==="Rapports"?"▥":group.label==="Paramètres"?"⚙":"▤"}</span><strong>{group.label}</strong><small>{matching.length ? matching.length+" rôle(s)" : "Non attribué"}</small></article>;
        })}</div>
        <a href="/administration" className="users-permissions-link">Configurer les rôles et permissions →</a>
      </section>

      <div className="users-reference-actions"><button type="button" onClick={() => window.print()}>▣ Imprimer la liste</button><button type="button" onClick={() => window.print()}>⇩ Exporter PDF</button><button type="button" onClick={() => {const data=users.map(user=>[user.fullName,user.username,user.roles.join(" / "),user.status].join(";")).join("\n");const blob=new Blob(["Nom;Identifiant;Rôles;État\n"+data],{type:"text/csv;charset=utf-8"});const url=URL.createObjectURL(blob);const link=document.createElement("a");link.href=url;link.download="utilisateurs-boutika.csv";link.click();URL.revokeObjectURL(url);}}>↗ Exporter CSV</button></div>
    </div>
  );
}
