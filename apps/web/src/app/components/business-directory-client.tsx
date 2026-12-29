"use client";
import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";

type RecordItem = { id: string; name: string; phone: string | null; email: string | null; address: string | null; taxNumber: string | null; notes: string | null; contactName?: string | null; salesCount?: number; purchasesCount?: number };
type FormState = { name: string; contactName: string; phone: string; email: string; address: string; taxNumber: string; notes: string };
const empty: FormState = { name: "", contactName: "", phone: "", email: "", address: "", taxNumber: "", notes: "" };

export default function BusinessDirectoryClient({ kind, endpoint }: { kind: "clients" | "fournisseurs"; endpoint: string }) {
  const [records,setRecords]=useState<RecordItem[]>([]);
  const [form,setForm]=useState<FormState>(empty);
  const [editing,setEditing]=useState("");
  const [query,setQuery]=useState("");
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const isSupplier=kind==="fournisseurs";
  const noun=isSupplier?"fournisseur":"client";
  const listKey=isSupplier?"suppliers":"customers";
  const idKey=isSupplier?"supplierId":"customerId";
  const countKey=isSupplier?"purchasesCount":"salesCount";
  const load=useCallback(async()=>{
    setLoading(true);setError("");
    try{const response=await fetch(endpoint+"?q="+encodeURIComponent(query),{cache:"no-store"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Chargement impossible.");setRecords(data[listKey]||[]);}
    catch(e){setError(e instanceof Error?e.message:"Chargement impossible.");}
    finally{setLoading(false);}
  },[endpoint,listKey,query]);
  useEffect(()=>{void load()},[load]);
  function edit(item:RecordItem){setEditing(item.id);setForm({name:item.name,contactName:item.contactName||"",phone:item.phone||"",email:item.email||"",address:item.address||"",taxNumber:item.taxNumber||"",notes:item.notes||""});setNotice("");}
  function reset(){setEditing("");setForm(empty);}
  async function save(e:FormEvent){e.preventDefault();setBusy(true);setError("");setNotice("");try{const response=await fetch(endpoint,{method:editing?"PATCH":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(editing?{[idKey]:editing,...form}:{...form})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Enregistrement impossible.");setNotice(editing?"Fiche modifiée.":(isSupplier?"Fournisseur":"Client")+" ajouté.");reset();await load();}catch(e){setError(e instanceof Error?e.message:"Enregistrement impossible.");}finally{setBusy(false);}}
  async function archive(id:string){if(!window.confirm("Désactiver cette fiche ? L'historique commercial sera conservé."))return;setError("");try{const response=await fetch(endpoint,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({[idKey]:id,isActive:false})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Désactivation impossible.");await load();}catch(e){setError(e instanceof Error?e.message:"Désactivation impossible.");}}
  return <section className="business-directory">
    <div className="business-directory-toolbar"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder={"Rechercher un "+noun+"…"} /><span>{records.length} fiche(s)</span></div>
    {error&&<p className="catalog-feedback catalog-error" role="alert">{error}</p>}{notice&&<p className="catalog-feedback" role="status">{notice}</p>}
    <form className="business-directory-form" onSubmit={save}>
      <div className="sales-panel-heading"><div><span>RÉPERTOIRE COMMERCIAL</span><h2>{editing?"Modifier la fiche": "Ajouter un "+noun}</h2></div>{editing&&<button type="button" onClick={reset}>Annuler</button>}</div>
      <div className="business-directory-fields">
        <label>Nom / raison sociale<input required minLength={2} maxLength={160} value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>
        {isSupplier&&<label>Personne de contact<input value={form.contactName} onChange={e=>setForm({...form,contactName:e.target.value})}/></label>}
        <label>Téléphone<input value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/></label>
        <label>E-mail<input type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label>
        <label>Adresse<input value={form.address} onChange={e=>setForm({...form,address:e.target.value})}/></label>
        <label>N° fiscal / identification<input value={form.taxNumber} onChange={e=>setForm({...form,taxNumber:e.target.value})}/></label>
        <label className="directory-notes">Notes<textarea rows={2} value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/></label>
      </div>
      <button className="sales-confirm-button" disabled={busy}>{busy?"Enregistrement…":editing?"Enregistrer les modifications":"Ajouter le "+noun}</button>
    </form>
    <div className="business-directory-list"><div className="sales-panel-heading"><div><span>FICHIER ACTIF</span><h2>{isSupplier?"Fournisseurs":"Clients"}</h2></div><button type="button" onClick={()=>void load()}>Actualiser</button></div>
      {loading?<p className="catalog-empty">Chargement…</p>:records.length===0?<p className="catalog-empty">Aucun {noun} enregistré.</p>:records.map(item=><article className="business-directory-row" key={item.id}><div className="directory-avatar">{item.name.slice(0,1).toUpperCase()}</div><div className="directory-main"><strong>{item.name}</strong><small>{item.contactName?item.contactName+" · ":""}{item.phone||item.email||"Coordonnées non renseignées"}</small><small>{item.address||"Adresse non renseignée"}</small></div><span className="directory-count">{item[countKey]||0}<small>{isSupplier?"achats":"ventes"}</small></span><button type="button" onClick={()=>edit(item)}>Modifier</button><button type="button" onClick={()=>void archive(item.id)}>Désactiver</button></article>)}
    </div>
  </section>;
}
