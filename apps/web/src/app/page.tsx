"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Stage = "dtech" | "signature" | "boutika";

export default function SplashPage() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("dtech");

  useEffect(() => {
    const first = window.setTimeout(() => setStage("signature"), 3000);
    return () => window.clearTimeout(first);
  }, []);

  useEffect(() => {
    if (stage !== "signature") return;
    const second = window.setTimeout(() => setStage("boutika"), 3000);
    return () => window.clearTimeout(second);
  }, [stage]);

  useEffect(() => {
    if (stage !== "boutika") return;
    const third = window.setTimeout(() => router.replace("/connexion"), 4000);
    return () => window.clearTimeout(third);
  }, [stage, router]);

  return (
    <main className={`startup-screen startup-screen--${stage}`} aria-label="Démarrage de BOUTIKä">
      {stage === "dtech" && (
        <section className="startup-brand" aria-label="DTECH Technologies">
          <div className="startup-logo-wrap">
            <img src="/assets/branding/dtech-logo.png" alt="Logo DTECH" />
          </div>
          <span className="startup-progress" />
        </section>
      )}
      {stage === "signature" && (
        <section className="startup-signature">
          <span className="signature-rule" />
          <p>From <strong>DSQUARE Technologies</strong></p>
          <span className="signature-rule signature-rule--short" />
        </section>
      )}
      {stage === "boutika" && (
        <>
          <div className="startup-status" aria-hidden="true"><span>9:41</span><span>▮▮▮ ◉ ▰</span></div>
          <header className="boutika-splash-heading">
            <div className="boutika-symbol" aria-hidden="true">
              <span className="boutika-symbol-bag">▱</span><span className="boutika-symbol-cart">🛒</span>
            </div>
            <h1>BOUTIK<span>ä</span></h1>
            <p>Gérez votre boutique<br />en toute simplicité</p>
            <i />
          </header>
          <section className="boutika-splash-art" aria-label="Illustrations 3D de boutique et de chariot">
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
        </>
      )}
    </main>
  );
}
