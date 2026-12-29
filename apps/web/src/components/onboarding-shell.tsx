"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { CreatorAccessTrigger } from "./creator-access-trigger";

export function OnboardingShell({step,title,subtitle,children}:{step:number;title:string;subtitle:string;children:ReactNode}) {
  const steps=["Licence","Entreprise","Administrateur"];
  return <main className="onboarding-screen onboarding-reference-screen">
    <div className="onboarding-violet-wash" aria-hidden="true" />
    <header className="onboarding-header onboarding-reference-header">
      <Link href="/" className="onboarding-brand-image" aria-label="BOUTIKä">
        <img src="/assets/branding/Boutika_logo_horizontal.png" alt="BOUTIKä — Gérez votre commerce en toute simplicité !" />
      </Link>
    </header>
    <section className="onboarding-card onboarding-reference-card">
      <nav className="onboarding-progress onboarding-reference-progress" aria-label="Progression de la configuration">
        {steps.map((s,i)=><div className={i+1<=step?"is-active":""} key={s}>
          <span>{i+1<step?"✓":i+1}</span><small>{s}</small>
        </div>)}
      </nav>
      <div className="onboarding-reference-content">
        <span className="onboarding-reference-accent" aria-hidden="true" />
        <h1>{title}</h1><p className="onboarding-subtitle">{subtitle}</p>
        {children}
      </div>
    </section>
    <footer className="onboarding-footer onboarding-reference-footer">
      <span className="onboarding-footer-rule" aria-hidden="true" />
      <CreatorAccessTrigger>Built with DSQUARE Technologies _ DTECH by Musagara Daniel</CreatorAccessTrigger>
      <span className="onboarding-footer-rule" aria-hidden="true" />
      <small>Copyright © 2027</small>
    </footer>
  </main>;
}
