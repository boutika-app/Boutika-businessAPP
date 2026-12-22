"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { OnboardingShell } from "@/components/onboarding-shell";

export default function LicencePage(){
 const router=useRouter();
 const [mode,setMode]=useState<"new"|"existing">("new");
 const [license,setLicense]=useState("");
 const [error,setError]=useState("");
 function next(e:React.FormEvent){e.preventDefault();if(!license.trim()){setError("Saisissez votre clé de licence pour continuer.");return;}sessionStorage.setItem("boutika_license",license.trim());sessionStorage.setItem("boutika_setup_mode",mode);router.push("/entreprise");}
 return <OnboardingShell step={1} title="Activez votre espace" subtitle="Votre licence sécurise l’accès à votre environnement BOUTIKä.">
  <form className="onboarding-form" onSubmit={next}>
   <div className="onboarding-choice-grid">
    <button type="button" className={mode==="new"?"onboarding-choice selected":"onboarding-choice"} onClick={()=>setMode("new")}><strong>Nouvelle entreprise</strong><small>Créer un nouvel espace commercial</small></button>
    <button type="button" className={mode==="existing"?"onboarding-choice selected":"onboarding-choice"} onClick={()=>setMode("existing")}><strong>Licence existante</strong><small>Activer une licence déjà attribuée</small></button>
   </div>
   <label className="onboarding-label" htmlFor="license">Clé de licence</label>
   <input id="license" className="onboarding-input" value={license} onChange={e=>{setLicense(e.target.value);setError("");}} placeholder="Ex. BTA-XXXX-XXXX-XXXX" autoComplete="off" required />
   <p className="onboarding-hint">La licence sera vérifiée par le service central avant son attribution.</p>
   {error&&<p className="onboarding-error" role="alert">{error}</p>}
   <button className="onboarding-primary" type="submit">Vérifier et continuer <span>→</span></button>
  </form>
 </OnboardingShell>;
}
