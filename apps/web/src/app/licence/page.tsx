"use client";
import {useEffect,useState} from "react";
import {useRouter} from "next/navigation";
import {OnboardingShell} from "../../components/onboarding-shell";
function deviceKey(){let key=localStorage.getItem("boutika_device_key");if(!key){key=crypto.randomUUID();localStorage.setItem("boutika_device_key",key)}return key}
export default function LicencePage(){
 const router=useRouter();const[mode,setMode]=useState<"new"|"existing">("new");const[license,setLicense]=useState("");const[error,setError]=useState("");const[online,setOnline]=useState(false);const[busy,setBusy]=useState(false);const[termsAccepted,setTermsAccepted]=useState(false);
 useEffect(()=>{const update=()=>setOnline(navigator.onLine);update();addEventListener("online",update);addEventListener("offline",update);return()=>{removeEventListener("online",update);removeEventListener("offline",update)}},[]);
 async function next(e:React.FormEvent){e.preventDefault();setError("");if(!navigator.onLine){setError("Une connexion Internet est obligatoire pour activer une licence.");return}if(!license.trim()){setError("Saisissez votre clé de licence.");return}setBusy(true);try{const response=await fetch("/api/licences/activate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({licenseKey:license.trim(),deviceKey:deviceKey(),mode,termsAccepted,termsVersion:"1.0"})});const result=await response.json();if(!response.ok||!result.activated){setError(result.error||"Activation refusée.");return}sessionStorage.setItem("boutika_license_key",license.trim());localStorage.setItem("boutika_license_activated","true");localStorage.setItem("boutika_setup_mode",mode);if(mode==="existing"){localStorage.setItem("boutika_organization_id",result.organizationId);if(result.licenseId)localStorage.setItem("boutika_license_id",result.licenseId);localStorage.setItem("boutika_existing_license_login","true");router.push("/connexion");return}if(result.organizationId){localStorage.setItem("boutika_organization_id",result.organizationId);sessionStorage.setItem("boutika_company_id",result.organizationId);if(result.setupStage==="ADMIN_PENDING"){router.push("/administrateur")}else{router.push("/entreprise")}}else{router.push("/entreprise")}}catch{setError("Serveur de licences inaccessible. L’activation hors ligne est impossible.")}finally{setBusy(false)}}
 return <OnboardingShell step={1} title="Choisissez votre entreprise" subtitle="Créez votre entreprise ou connectez-vous à une entreprise existante.">
  <form className="onboarding-form onboarding-reference-form" onSubmit={next}>
   <div className="onboarding-choice-grid onboarding-reference-choices">
    <button type="button" className={mode==="new"?"onboarding-choice onboarding-reference-choice selected":"onboarding-choice onboarding-reference-choice"} onClick={()=>setMode("new")}><span className="reference-choice-icon">＋</span><strong>Créer votre entreprise</strong><span className="reference-choice-arrow">›</span></button>
    <button type="button" className={mode==="existing"?"onboarding-choice onboarding-reference-choice selected":"onboarding-choice onboarding-reference-choice"} onClick={()=>setMode("existing")}><span className="reference-choice-icon reference-link-icon">↗</span><strong>Relier cet appareil à une licence existante</strong><span className="reference-choice-arrow">›</span></button>
   </div>
   <label className="onboarding-label onboarding-reference-label" htmlFor="license"><span aria-hidden="true">⚿</span> Clé de licence</label>
   <input id="license" className="onboarding-input onboarding-reference-input" value={license} onChange={e=>setLicense(e.target.value.toUpperCase())} placeholder="BTA-XXXXXXXX-XXXXXXX-XXXXXXX" autoComplete="off" required/>
   <label className="onboarding-terms-check onboarding-reference-terms"><input type="checkbox" checked={termsAccepted} onChange={e=>setTermsAccepted(e.target.checked)} required/><span>J’accepte les <a href="/conditions" target="_blank" rel="noreferrer">conditions d’utilisation</a></span></label>
   {error&&<p className="onboarding-error" role="alert">{error}</p>}
   <button className="onboarding-primary onboarding-reference-primary" type="submit" disabled={busy||!online||!termsAccepted}>{busy?"Vérification…":"Vérifier et activer"} <span>›</span></button>
   {!online&&<p className="onboarding-hint onboarding-reference-network">Connexion Internet requise pour activer une licence.</p>}
  </form>
 </OnboardingShell>
}
