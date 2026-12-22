"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { OnboardingShell } from "../../components/onboarding-shell";

export default function CompanyPage(){
 const router=useRouter();const inputRef=useRef<HTMLInputElement>(null);
 useEffect(() => {
  if (window.localStorage.getItem("boutika_license_activated") !== "true") router.replace("/licence");
 }, [router]);

 const [name,setName]=useState("");const [sector,setSector]=useState("");const [phone,setPhone]=useState("");const [address,setAddress]=useState("");const [logo,setLogo]=useState("");
 function choose(file?:File){if(!file)return;if(!file.type.startsWith("image/"))return;const reader=new FileReader();reader.onload=()=>setLogo(String(reader.result||""));reader.readAsDataURL(file);}
 function next(e:React.FormEvent){e.preventDefault();sessionStorage.setItem("boutika_company",JSON.stringify({name,sector,phone,address,logo}));router.push("/administrateur");}
 return <OnboardingShell step={2} title="Présentez votre entreprise" subtitle="Ces informations personnaliseront votre espace de gestion.">
  <form className="onboarding-form" onSubmit={next}>
   <div className="company-logo-upload" onClick={()=>inputRef.current?.click()} role="button" tabIndex={0} onKeyDown={e=>e.key==="Enter"&&inputRef.current?.click()}>
    {logo?<img src={logo} alt="Aperçu du logo importé"/>:<><span className="upload-plus">＋</span><strong>Importer le logo</strong><small>PNG, JPG ou WEBP</small></>}
   </div>
   <input ref={inputRef} hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>choose(e.target.files?.[0])}/>
   <label className="onboarding-label" htmlFor="company-name">Nom de l’entreprise</label><input id="company-name" className="onboarding-input" value={name} onChange={e=>setName(e.target.value)} placeholder="Nom commercial" required/>
   <label className="onboarding-label" htmlFor="sector">Secteur d’activité</label><input id="sector" className="onboarding-input" value={sector} onChange={e=>setSector(e.target.value)} placeholder="Ex. Commerce, quincaillerie…" required/>
   <div className="onboarding-two-cols"><div><label className="onboarding-label" htmlFor="phone">Téléphone</label><input id="phone" className="onboarding-input" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+243…" required/></div><div><label className="onboarding-label" htmlFor="address">Adresse</label><input id="address" className="onboarding-input" value={address} onChange={e=>setAddress(e.target.value)} placeholder="Ville, commune" required/></div></div>
   <button className="onboarding-primary" type="submit">Enregistrer l’entreprise <span>→</span></button>
  </form>
 </OnboardingShell>;
}
