"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { CreatorAccessTrigger } from "@/components/creator-access-trigger";

export function OnboardingShell({step,title,subtitle,children}:{step:number;title:string;subtitle:string;children:ReactNode}) {
  const steps=["Licence","Entreprise","Administrateur"];
  return <main className="onboarding-screen">
    <div className="onboarding-violet-wash" aria-hidden="true" />
    <header className="onboarding-header">
      <Link href="/" className="onboarding-wordmark" aria-label="BOUTIKä">BOUTIK<span>ä</span></Link>
      <span className="onboarding-header-tag">CONFIGURATION INITIALE</span>
    </header>
    <section className="onboarding-card">
      <div className="onboarding-progress">{steps.map((s,i)=><div className={i+1<=step?"is-active":""} key={s}><span>{i+1<step?"✓":i+1}</span><small>{s}</small></div>)}</div>
      <p className="onboarding-eyebrow">ÉTAPE {step} SUR 3</p>
      <h1>{title}</h1><p className="onboarding-subtitle">{subtitle}</p>
      {children}
    </section>
    <footer className="onboarding-footer">
      <CreatorAccessTrigger>Built with DSQUARE Technologies _ DTECH  by Musagara Daniel</CreatorAccessTrigger>
      <small>Copyright © 2027</small>
    </footer>
  </main>;
}
