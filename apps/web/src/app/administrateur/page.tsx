"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { OnboardingShell } from "../../components/onboarding-shell";

export default function AdminPage(){
 const router=useRouter();const [fullName,setFullName]=useState("");const [username,setUsername]=useState("");const [password,setPassword]=useState("");const [confirm,setConfirm]=useState("");const [error,setError]=useState("");
 useEffect(() => {
  if (window.localStorage.getItem("boutika_license_activated") !== "true") { router.replace("/licence"); return; }
  if (!sessionStorage.getItem("boutika_company")) router.replace("/entreprise");
 }, [router]);

 function finish(e:React.FormEvent){e.preventDefault();if(password.length<10){setError("Le mot de passe doit contenir au moins 10 caractères.");return;}if(password!==confirm){setError("Les deux mots de passe ne correspondent pas.");return;}sessionStorage.setItem("boutika_admin",JSON.stringify({fullName,username}));localStorage.setItem("boutika_setup_complete","true");router.push("/connexion?configuration=terminee");}
 return <OnboardingShell step={3} title="Créez l’administrateur" subtitle="Ce compte disposera des droits de gestion de votre entreprise.">
  <form className="onboarding-form" onSubmit={finish}>
   <label className="onboarding-label" htmlFor="admin-name">Nom complet</label><input id="admin-name" className="onboarding-input" value={fullName} onChange={e=>setFullName(e.target.value)} placeholder="Votre nom complet" required/>
   <label className="onboarding-label" htmlFor="admin-user">Nom d’utilisateur</label><input id="admin-user" className="onboarding-input" value={username} onChange={e=>setUsername(e.target.value)} placeholder="Identifiant de connexion" autoComplete="username" required/>
   <label className="onboarding-label" htmlFor="admin-password">Mot de passe</label><input id="admin-password" className="onboarding-input" type="password" value={password} onChange={e=>setPassword(e.target.value)} autoComplete="new-password" placeholder="10 caractères minimum" required/>
   <label className="onboarding-label" htmlFor="admin-confirm">Confirmer le mot de passe</label><input id="admin-confirm" className="onboarding-input" type="password" value={confirm} onChange={e=>setConfirm(e.target.value)} autoComplete="new-password" placeholder="Répétez le mot de passe" required/>
   {error&&<p className="onboarding-error" role="alert">{error}</p>}
   <button className="onboarding-primary" type="submit">Terminer la configuration <span>→</span></button>
  </form>
 </OnboardingShell>;
}
