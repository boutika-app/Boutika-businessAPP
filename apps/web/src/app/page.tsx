"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Stage = "dtech" | "boutika";

export default function SplashPage() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("dtech");
  const [showCart, setShowCart] = useState(false);

  useEffect(() => {
    if (stage === "dtech") {
      const timer = window.setTimeout(() => setStage("boutika"), 3000);
      return () => window.clearTimeout(timer);
    }
    const cartTimer = window.setTimeout(() => setShowCart(true), 3000);
    const routeTimer = window.setTimeout(() => router.replace("/connexion"), 6000);
    return () => { window.clearTimeout(cartTimer); window.clearTimeout(routeTimer); };
  }, [stage, router]);

  if (stage === "dtech") {
    return (
      <main className="dtech-intro" aria-label="DTECH, une technologie DSQUARE">
        <div className="dtech-intro__grid" aria-hidden="true" />
        <div className="dtech-intro__ambient dtech-intro__ambient--left" aria-hidden="true" />
        <div className="dtech-intro__ambient dtech-intro__ambient--right" aria-hidden="true" />
        <div className="dtech-intro__orbit dtech-intro__orbit--one" aria-hidden="true" />
        <div className="dtech-intro__orbit dtech-intro__orbit--two" aria-hidden="true" />
        <div className="dtech-intro__particles" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /><i /></div>
        <section className="dtech-intro__identity">
          <div className="dtech-intro__halo" aria-hidden="true" />
          <div className="dtech-intro__logo-stage">
            <img className="dtech-intro__logo" src="/assets/branding/dtech-logo.png" alt="DTECH" />
          </div>
          <p className="dtech-intro__caption">A DSQUARE TECHNOLOGY</p>
        </section>
        <div className="dtech-intro__footline" aria-hidden="true">DIGITAL INNOVATION&nbsp; • &nbsp;TECHNOLOGY&nbsp; • &nbsp;DESIGN</div>
      </main>
    );
  }

  return (
    <main className="startup-screen startup-screen--boutika" aria-label="Démarrage de BOUTIKä">
      <header className="boutika-splash-heading">
        <div className="boutika-symbol" aria-hidden="true">
          <span className="boutika-symbol-bag">▱</span><span className="boutika-symbol-cart">🛒</span>
        </div>
        <h1>BOUTIK<span>ä</span></h1>
        <p>Gérez votre boutique<br />en toute simplicité</p>
        <i />
      </header>
      <section className={`boutika-splash-art ${showCart ? "is-cart-visible" : "is-store-only"}`} aria-label="Illustrations 3D de boutique et de chariot">
        <div className="boutika-glow" />
        <img className="boutika-store-image" src="/assets/3d/boutika-store-3d(1).png" alt="Boutique 3D" />
        <img className="boutika-cart-image" src="/assets/3d/boutika-shopping-cart-3d(1).png" alt="Chariot 3D" />
        <span className="boutika-spark boutika-spark--one" />
        <span className="boutika-spark boutika-spark--two" />
      </section>
      <footer className="boutika-splash-footer">
        <div className="boutika-loading-ring" />
        <p>Built with DSQUARE Technologies by Musagara Daniel</p>
        <small>Copyright 2027</small>
        <div className="boutika-loading-track"><span /></div>
      </footer>
    </main>
  );
}