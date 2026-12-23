"use client";

import { ChangeEvent, FormEvent, useEffect, useState } from "react";
type Company = { id:string; name:string; sector:string|null; phone:string|null; address:string|null; currency:string; logoUrl:string|null };
export default function CompanySettings(){
 const [company,setCompany]=useState<Company|null>(null);
 const [form,setForm]=useState({name:"",sector:"",phone:"",address:"",currency:"CDF",logoUrl:""});
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 useEffect(()=>{let active=true;fetch("/api/company/settings",{cache:"no-store"}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||"Paramètres indisponibles.");if(active){setCompany(d.company);setForm({name:d.company.name,sector:d.company.sector||"",phone:d.company.phone||"",address:d.company.address||"",currency:d.company.currency||"CDF",logoUrl:d.company.logoUrl||""})}}).catch(e=>{if(active)setError(e instanceof Error?e.message:"Paramètres indisponibles.")}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[]);
 function set<K extends keyof typeof form>(key:K,value:string){setForm(old=>({...old,[key]:value}))}
 function choose(event:ChangeEvent<HTMLInputElement>){const file=event.target.files?.[0];if(!file)return;if(!["image/png","image/jpeg","image/webp"].includes(file.type)){setError("Format de logo non accepté.");return}if(file.size>2*1024*1024){setError("Le logo ne doit pas dépasser 2 Mo.");return}const reader=new FileReader();reader.onload=()=>set("logoUrl",String(reader.result||""));reader.readAsDataURL(file)}
 async function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();setBusy(true);setError("");setNotice("");try{const response=await fetch("/api/company/settings",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(form)});const data=await response.json();if(!response.ok)throw new Error(data.error||"Enregistrement impossible.");setCompany(data.company);setNotice("Les paramètres de l’entreprise ont été enregistrés.");}catch(e){setError(e instanceof Error?e.message:"Enregistrement impossible.")}finally{setBusy(false)}}
 if(loading)return <section className="catalog-panel"><p className="catalog-empty">Chargement des paramètres de l’entreprise…</p></section>;
 return <section className="catalog-panel company-settings"><h2>Identité et coordonnées</h2><p className="role-note">Ces informations sont enregistrées sur le serveur et rattachées à votre entreprise.</p>{error&&<p className="catalog-feedback catalog-error" role="alert">{error}</p>}{notice&&<p className="catalog-feedback" role="status">{notice}</p>}
 <form onSubmit={submit}>
  <div className="company-logo-edit">{form.logoUrl?<img src={form.logoUrl} alt="Logo de l’entreprise"/>:<span>Bä</span>}<label>Logo de l’entreprise<input type="file" accept="image/png,image/jpeg,image/webp" onChange={choose}/><small>PNG, JPG ou WEBP · 2 Mo maximum</small></label><button type="button" className="catalog-actions-button" onClick={()=>set("logoUrl","")}>Retirer le logo</button></div>
  <div className="company-settings-grid">
   <label>Nom de l’entreprise<input value={form.name} onChange={e=>set("name",e.target.value)} required minLength={2} maxLength={120}/></label>
   <label>Secteur d’activité<input value={form.sector} onChange={e=>set("sector",e.target.value)} required minLength={2} maxLength={100}/></label>
   <label>Téléphone<input value={form.phone} onChange={e=>set("phone",e.target.value)} required minLength={5} maxLength={40}/></label>
   <label>Adresse<input value={form.address} onChange={e=>set("address",e.target.value)} required minLength={2} maxLength={180}/></label>
   <label>Devise principale<select value={form.currency} onChange={e=>set("currency",e.target.value)}><option value="CDF">Franc congolais (CDF)</option><option value="USD">Dollar américain (USD)</option><option value="EUR">Euro (EUR)</option></select></label>
  </div>
  <button type="submit" disabled={busy}>{busy?"Enregistrement…":"Enregistrer les paramètres"}</button>
 </form></section>;
}
