"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Stage = "dtech" | "boutika";

export default function SplashPage() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("dtech");

  useEffect(() => {
    if (stage === "dtech") {
      const timer = window.setTimeout(() => setStage("boutika"), 2800);
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(() => router.replace("/connexion"), 4800);
    return () => window.clearTimeout(timer);
  }, [stage, router]);

  if (stage === "dtech") {
    return (
      <>
      <link rel="preload" as="image" href="/assets/branding/bck_mobile.png" fetchPriority="high" />
      <link rel="preload" as="image" href="/assets/branding/bck_desk.png" fetchPriority="high" />
      <link rel="preload" as="image" href="/assets/branding/dtech-logo.png" fetchPriority="high" />
      <link rel="preload" as="image" href="/assets/branding/boutika_logo_vertical.png" />
      <link rel="preload" as="image" href="/assets/branding/Boutika_logo_horizontal.png" />
      <link rel="preload" as="image" href="/assets/3d/boutika-shopping-cart-3d(1).png" />
      <main className="dtech-intro" aria-label="DTECH, une technologie DSQUARE">
        <section className="dtech-intro__identity">
          <div className="dtech-intro__logo-stage">
            <img className="dtech-intro__logo" src="/assets/branding/dtech-logo.png" alt="DTECH" />
          </div>
          <p className="dtech-intro__caption">A DSQUARE TECHNOLOGY</p>
          <p className="dtech-intro__signature">Built with DSQUARE Technologies _ DTECH  by Musagara Daniel</p>
        </section>
      </main>
      </>
    );
  }

  return (
    <main className="startup-screen startup-screen--boutika" aria-label="Démarrage de BOUTIKä">
      <header className="boutika-splash-heading">
        <picture className="boutika-splash-logo">
          <source media="(min-width: 700px)" srcSet="/assets/branding/Boutika_logo_horizontal.png" />
          <img src="/assets/branding/boutika_logo_vertical.png" alt="BOUTIKä" />
        </picture>
        <p>Gérez votre boutique<br />en toute simplicité</p>
      </header>
      <section className="boutika-splash-art" aria-label="Animation du chariot BOUTIKä">
        <img className="boutika-cart-image" src="/assets/3d/boutika-shopping-cart-3d(1).png" alt="Chariot de courses BOUTIKä" />
      </section>
      <footer className="boutika-splash-footer">
        <div className="boutika-loading-ring" aria-hidden="true" />
        <p>Built with DSQUARE Technologies _ DTECH  by Musagara Daniel</p>
        <small>Copyright © 2027</small>
        <div className="boutika-loading-track"><span /></div>
      </footer>
    </main>
  );
}
