"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { CreatorAccessTrigger } from "./creator-access-trigger";

export function OnboardingShell({step,title,subtitle,children}:{step:number;title:string;subtitle:string;children:ReactNode}) {
  const steps=["Licence","Entreprise","Administrateur"];
  return <main className="onboarding-screen onboarding-reference-screen">
    <div className="onboarding-violet-wash" aria-hidden="true" />
    <header className="onboarding-header onboarding-reference-header">
      <Link href="/" className="onboarding-brand-wordmark" aria-label="BOUTIKä">
        <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
          <path d="M5 8h5l4.2 23.2a3 3 0 0 0 3 2.5h20.1a3 3 0 0 0 2.9-2.2L44 16H12" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
          <path d="M16 23h25M20 16l2 15M31 16l-1 15" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round"/>
          <circle cx="19" cy="40" r="3.2" fill="currentColor"/><circle cx="36" cy="40" r="3.2" fill="currentColor"/>
        </svg>
        <span>BOUTIK<span>ä</span></span>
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
