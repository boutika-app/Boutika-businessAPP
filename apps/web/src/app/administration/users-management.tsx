"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

type ManagedUser = {
  id: string;
  fullName: string;
  username: string;
  status: "ACTIVE" | "SUSPENDED" | "INVITED";
  createdAt: string;
  roles: string[];
};

export default function UsersManagement() {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [resetUserId, setResetUserId] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/users", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Chargement des comptes impossible.");
      setUsers(result.users as ManagedUser[]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Chargement des comptes impossible.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadUsers(); }, [loadUsers]);

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, username, password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Création du compte impossible.");
      setFullName("");
      setUsername("");
      setPassword("");
      setNotice("Compte utilisateur créé avec le rôle standard.");
      await loadUsers();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Création du compte impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(user: ManagedUser) {
    const status = user.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, status }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Modification impossible.");
      setNotice(status === "ACTIVE" ? "Compte réactivé." : "Compte suspendu et sessions révoquées.");
      await loadUsers();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Modification impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function resetUserPassword(event: FormEvent<HTMLFormElement>, userId: string) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, newPassword }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Réinitialisation impossible.");
      setResetUserId(null);
      setNewPassword("");
      setNotice("Mot de passe réinitialisé ; les anciennes sessions ont été révoquées.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Réinitialisation impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="users-management">
      <section className="users-create-card">
        <h2>Créer un compte utilisateur</h2>
        <p>Le nouveau compte reçoit le rôle standard. Seul un administrateur autorisé peut gérer les comptes de cette entreprise.</p>
        <form onSubmit={createUser}>
          <label>Nom complet<input value={fullName} onChange={event => setFullName(event.target.value)} required minLength={2} maxLength={120} /></label>
          <label>Nom d’utilisateur<input value={username} onChange={event => setUsername(event.target.value)} required minLength={3} maxLength={40} autoComplete="off" /></label>
          <label>Mot de passe initial<input type="password" value={password} onChange={event => setPassword(event.target.value)} required minLength={10} maxLength={200} autoComplete="new-password" /></label>
          <button type="submit" disabled={busy}>{busy ? "Traitement…" : "Créer le compte"}</button>
        </form>
      </section>

      {error && <p className="users-feedback users-feedback--error" role="alert">{error}</p>}
      {notice && <p className="users-feedback" role="status">{notice}</p>}

      <section className="users-list-card">
        <div className="users-list-heading"><div><h2>Comptes de l’entreprise</h2><p>Les comptes et rôles sont isolés par entreprise.</p></div><button type="button" onClick={() => void loadUsers()} disabled={loading}>Actualiser</button></div>
        {loading ? <p className="users-empty">Chargement des comptes…</p> : users.length === 0 ? <p className="users-empty">Aucun compte utilisateur.</p> : (
          <div className="users-table-wrap">
            <table>
              <thead><tr><th>Utilisateur</th><th>Rôle</th><th>État</th><th>Action</th></tr></thead>
              <tbody>
                {users.map(user => (
                  <tr key={user.id}>
                    <td><strong>{user.fullName}</strong><small>@{user.username}</small></td>
                    <td>{user.roles.join(", ") || "Aucun rôle"}</td>
                    <td><span className={user.status === "ACTIVE" ? "users-status users-status--active" : "users-status users-status--suspended"}>{user.status === "ACTIVE" ? "Actif" : user.status === "SUSPENDED" ? "Suspendu" : "Invité"}</span></td>
                    <td><div className="users-row-actions"><button type="button" onClick={() => void changeStatus(user)} disabled={busy || user.status === "INVITED"}>{user.status === "ACTIVE" ? "Suspendre" : "Réactiver"}</button><button type="button" className="users-reset-toggle" onClick={() => { setResetUserId(resetUserId === user.id ? null : user.id); setNewPassword(""); }}>Mot de passe</button></div>{resetUserId === user.id && <form className="users-reset-form" onSubmit={event => void resetUserPassword(event, user.id)}><input type="password" value={newPassword} onChange={event => setNewPassword(event.target.value)} minLength={10} maxLength={200} autoComplete="new-password" placeholder="Nouveau mot de passe" required/><button type="submit" disabled={busy}>Confirmer</button></form>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
