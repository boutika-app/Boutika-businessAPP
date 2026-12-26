"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
type Permission = { key: string; description: string };
type Role = { id: string; name: string; description: string | null; permissions: string[]; usersCount: number; system: boolean };
type User = { id: string; fullName: string; username: string; roleIds: string[] };

export default function RolesManagement() {
  const [roles,setRoles]=useState<Role[]>([]);
  const [users,setUsers]=useState<User[]>([]);
  const [permissions,setPermissions]=useState<Permission[]>([]);
  const [name,setName]=useState("");
  const [description,setDescription]=useState("");
  const [selected,setSelected]=useState<string[]>([]);
  const [assignUser,setAssignUser]=useState("");
  const [assignRole,setAssignRole]=useState("");
  const [editingRole,setEditingRole]=useState<string|null>(null);
  const [editPermissions,setEditPermissions]=useState<string[]>([]);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");

  const load=useCallback(async()=>{
    setLoading(true);
    try{
      const response=await fetch("/api/admin/roles",{cache:"no-store"});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||"Rôles indisponibles.");
      setRoles(data.roles);setUsers(data.users);setPermissions(data.availablePermissions);
      if(!assignUser&&data.users[0])setAssignUser(data.users[0].id);
      if(!assignRole&&data.roles[0])setAssignRole(data.roles[0].id);
    }catch(cause){setError(cause instanceof Error?cause.message:"Rôles indisponibles.");}
    finally{setLoading(false);}
  },[assignRole,assignUser]);
  useEffect(()=>{void load()},[load]);

  async function createRole(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setBusy(true);setError("");setNotice("");
    try{
      const response=await fetch("/api/admin/roles",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,description,permissionKeys:selected})});
      const data=await response.json();if(!response.ok)throw new Error(data.error||"Création du rôle impossible.");
      setName("");setDescription("");setSelected([]);setNotice("Rôle personnalisé créé.");await load();
    }catch(cause){setError(cause instanceof Error?cause.message:"Création du rôle impossible.");}
    finally{setBusy(false);}
  }
  async function assign(){
    if(!assignUser||!assignRole)return;setBusy(true);setError("");setNotice("");
    try{
      const response=await fetch("/api/admin/roles",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"assign",userId:assignUser,roleId:assignRole})});
      const data=await response.json();if(!response.ok)throw new Error(data.error||"Attribution impossible.");
      setNotice("Rôle attribué. L’utilisateur devra se reconnecter.");await load();
    }catch(cause){setError(cause instanceof Error?cause.message:"Attribution impossible.");}
    finally{setBusy(false);}
  }
  async function savePermissions(role:Role){
    setBusy(true);setError("");setNotice("");
    try{
      const response=await fetch("/api/admin/roles",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"permissions",roleId:role.id,permissionKeys:editPermissions})});
      const data=await response.json();if(!response.ok)throw new Error(data.error||"Mise à jour impossible.");
      setEditingRole(null);setNotice("Permissions du rôle mises à jour.");await load();
    }catch(cause){setError(cause instanceof Error?cause.message:"Mise à jour impossible.");}
    finally{setBusy(false);}
  }
  async function removeRole(role:Role){
    if(!window.confirm("Supprimer le rôle « "+role.name+" » ?"))return;
    setBusy(true);setError("");setNotice("");
    try{
      const response=await fetch("/api/admin/roles?roleId="+encodeURIComponent(role.id),{method:"DELETE"});
      const data=await response.json();if(!response.ok)throw new Error(data.error||"Suppression impossible.");
      setNotice("Rôle supprimé.");await load();
    }catch(cause){setError(cause instanceof Error?cause.message:"Suppression impossible.");}
    finally{setBusy(false);}
  }
  const toggle=(list:string[],setter:(value:string[])=>void,key:string)=>setter(list.includes(key)?list.filter(x=>x!==key):[...list,key]);

  return <div className="roles-management">
    {error&&<p className="catalog-feedback catalog-error" role="alert">{error}</p>}
    {notice&&<p className="catalog-feedback" role="status">{notice}</p>}
    <section className="catalog-panel"><h2>Attribuer un rôle à un utilisateur</h2><div className="role-assign"><label>Utilisateur<select value={assignUser} onChange={e=>setAssignUser(e.target.value)}><option value="">Choisir</option>{users.map(u=><option key={u.id} value={u.id}>{u.fullName} · @{u.username}</option>)}</select></label><label>Rôle<select value={assignRole} onChange={e=>setAssignRole(e.target.value)}><option value="">Choisir</option>{roles.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label><button type="button" onClick={()=>void assign()} disabled={busy||!assignUser||!assignRole}>Attribuer le rôle</button></div><p className="role-note">L’attribution remplace les rôles précédents de l’utilisateur et révoque ses sessions actives.</p></section>
    <section className="catalog-panel"><h2>Créer un rôle personnalisé</h2><form className="role-create" onSubmit={createRole}><label>Nom du rôle<input value={name} onChange={e=>setName(e.target.value)} required minLength={2} maxLength={80}/></label><label>Description<input value={description} onChange={e=>setDescription(e.target.value)} maxLength={300}/></label><div className="role-permission-grid">{permissions.map(p=><label key={p.key}><input type="checkbox" checked={selected.includes(p.key)} onChange={()=>toggle(selected,setSelected,p.key)}/><span><strong>{p.key}</strong><small>{p.description}</small></span></label>)}</div><button type="submit" disabled={busy}>Créer le rôle ({selected.length} permission(s))</button></form></section>
    <section className="catalog-panel"><div className="catalog-list-heading"><div><h2>Rôles et permissions</h2><p>Les rôles système sont protégés.</p></div><button type="button" onClick={()=>void load()} disabled={loading}>Actualiser</button></div>
      {loading?<p className="catalog-empty">Chargement…</p>:roles.map(role=><article className="role-card" key={role.id}><div className="role-card-head"><div><h3>{role.name} {role.system&&<small>Rôle système</small>}</h3><p>{role.description||"Aucune description"} · {role.usersCount} utilisateur(s)</p></div>{!role.system&&<button type="button" className="catalog-archive" disabled={busy} onClick={()=>void removeRole(role)}>Supprimer</button>}</div>
        <div className="role-tags">{role.permissions.map(p=><span key={p}>{p}</span>)}</div>
        {!role.system&&<><button type="button" className="role-edit-button" onClick={()=>{setEditingRole(editingRole===role.id?null:role.id);setEditPermissions(role.permissions)}}>{editingRole===role.id?"Fermer":"Modifier les permissions"}</button>{editingRole===role.id&&<div className="role-permission-grid role-edit-grid">{permissions.map(p=><label key={p.key}><input type="checkbox" checked={editPermissions.includes(p.key)} onChange={()=>toggle(editPermissions,setEditPermissions,p.key)}/><span><strong>{p.key}</strong><small>{p.description}</small></span></label>)}<button type="button" disabled={busy} onClick={()=>void savePermissions(role)}>Enregistrer les permissions</button></div>}</>}
      </article>)}
    </section>
  </div>;
}
