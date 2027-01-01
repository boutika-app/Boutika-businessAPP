"use client";

import { ChangeEvent, FormEvent, useEffect, useState } from "react";
export default function CompanySettings(){
 const [form,setForm]=useState({name:"",sector:"",phone:"",address:"",email:"",rccm:"",nationalId:"",taxNumber:"",currency:"CDF",logoUrl:"",stampUrl:""});
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 useEffect(()=>{let active=true;fetch("/api/company/settings",{cache:"no-store"}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||"Paramètres indisponibles.");if(active){setForm({name:d.company.name,sector:d.company.sector||"",phone:d.company.phone||"",address:d.company.address||"",email:d.company.email||"",rccm:d.company.rccm||"",nationalId:d.company.nationalId||"",taxNumber:d.company.taxNumber||"",currency:d.company.currency||"CDF",logoUrl:d.company.logoUrl||"",stampUrl:d.company.stampUrl||""})}}).catch(e=>{if(active)setError(e instanceof Error?e.message:"Paramètres indisponibles.")}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[]);
 function set<K extends keyof typeof form>(key:K,value:string){setForm(old=>({...old,[key]:value}))}
 function choose(event:ChangeEvent<HTMLInputElement>,field:"logoUrl"|"stampUrl"){const file=event.target.files?.[0];if(!file)return;if(!["image/png","image/jpeg","image/webp"].includes(file.type)){setError("Format d’image non accepté.");return}if(file.size>2*1024*1024){setError("Chaque image ne doit pas dépasser 2 Mo.");return}const reader=new FileReader();reader.onload=()=>set(field,String(reader.result||""));reader.readAsDataURL(file)}
 async function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();setBusy(true);setError("");setNotice("");try{const response=await fetch("/api/company/settings",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({...form,logoUrl:form.logoUrl||null})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Enregistrement impossible.");setNotice("Les paramètres de l’entreprise ont été enregistrés.");}catch(e){setError(e instanceof Error?e.message:"Enregistrement impossible.")}finally{setBusy(false)}}
 if(loading)return <section className="catalog-panel"><p className="catalog-empty">Chargement des paramètres de l’entreprise…</p></section>;
 return <section className="catalog-panel company-settings"><h2>Identité et coordonnées</h2><p className="role-note">Ces informations sont enregistrées sur le serveur et rattachées à votre entreprise.</p>{error&&<p className="catalog-feedback catalog-error" role="alert">{error}</p>}{notice&&<p className="catalog-feedback" role="status">{notice}</p>}
 <form onSubmit={submit}>
  <div className="company-logo-edit">{form.logoUrl?<img src={form.logoUrl} alt="Logo de l’entreprise"/>:<span>Bä</span>}<label>Logo de l’entreprise<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>choose(e,"logoUrl")}/><small>PNG, JPG ou WEBP · 2 Mo maximum</small></label><button type="button" className="catalog-actions-button" onClick={()=>set("logoUrl","")}>Retirer le logo</button></div>
  <div className="company-stamp-edit">{form.stampUrl?<img src={form.stampUrl} alt="Sceau de l’entreprise"/>:<span>◎</span>}<label>Sceau / cachet de l’entreprise<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>choose(e,"stampUrl")}/><small>Facultatif · PNG, JPG ou WEBP · 2 Mo maximum</small></label><button type="button" className="catalog-actions-button" onClick={()=>set("stampUrl","")}>Retirer le sceau</button></div>
  <div className="company-settings-grid">
   <label>Nom de l’entreprise<input value={form.name} onChange={e=>set("name",e.target.value)} required minLength={2} maxLength={120}/></label>
   <label>Secteur d’activité<input value={form.sector} onChange={e=>set("sector",e.target.value)} required minLength={2} maxLength={100}/></label>
   <label>E-mail professionnel<input type="email" value={form.email} onChange={e=>set("email",e.target.value)} maxLength={160}/></label>
   <label>Téléphone<input value={form.phone} onChange={e=>set("phone",e.target.value)} required minLength={5} maxLength={40}/></label>
   <label>Adresse<input value={form.address} onChange={e=>set("address",e.target.value)} required minLength={2} maxLength={180}/></label>
   <label>RCCM<input value={form.rccm} onChange={e=>set("rccm",e.target.value)} maxLength={80}/></label>
   <label>Identification nationale<input value={form.nationalId} onChange={e=>set("nationalId",e.target.value)} maxLength={80}/></label>
   <label>Numéro impôt<input value={form.taxNumber} onChange={e=>set("taxNumber",e.target.value)} maxLength={80}/></label>
   <label>Devise principale<select value={form.currency} onChange={e=>set("currency",e.target.value)}><option value="CDF">Franc congolais (CDF)</option><option value="USD">Dollar américain (USD)</option><option value="EUR">Euro (EUR)</option></select></label>
  </div>
  <button type="submit" disabled={busy}>{busy?"Enregistrement…":"Enregistrer les paramètres"}</button>
 </form></section>;
}
