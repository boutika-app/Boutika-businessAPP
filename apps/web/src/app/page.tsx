"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Script from "next/script";
import { createElement } from "react";

const CartViewer = "model-viewer" as any;

export default function SplashPage() {
  const router = useRouter();

  useEffect(() => {
    const timer = window.setTimeout(() => router.replace("/connexion"), 3600);
    return () => window.clearTimeout(timer);
  }, [router]);

  return (
    <main className="splash-screen" aria-label="Démarrage de BOUTIKä">
      <Script
        type="module"
        src="https://cdn.jsdelivr.net/npm/@google/model-viewer@4.4.0/dist/model-viewer.min.js"
        strategy="afterInteractive"
      />
      <div className="device-status" aria-hidden="true"><span>9:41</span><span>▮▮▮ ◉ ▰</span></div>
      <div className="splash-curve splash-curve--one" />
      <div className="splash-curve splash-curve--two" />
      <header className="splash-heading">
        <div className="splash-mark"><img src="/icons/shopping-cart.svg" alt="" /><span className="mark-swoosh" /></div>
        <h1>BOUTIK<span>ä</span></h1>
        <p>Gérez votre boutique<br />en toute simplicité</p>
        <i className="brand-underline" />
      </header>

      <section className="splash-scene" aria-label="Illustrations 3D d’une boutique et d’un chariot">
        <div className="floating-tile floating-tile--stats">▥</div>
        <div className="floating-tile floating-tile--users">♧</div>
        <div className="floating-tile floating-tile--box">◇</div>
        <img
          className="splash-store-asset"
          src="https://mint.gg/free-3d-models/png/corner-grocery-store.png?v=2026-12-02"
          alt="Maquette 3D d’une boutique commerciale"
          fetchPriority="high"
        />
        {createElement(CartViewer, {
          class: "splash-cart-3d",
          src: "https://cdn.mint.gg/owned-artifacts/798c34e71c362ae125c15e32c7abe9b0f02ba312508bfdc377e41ff2c2350c63",
          alt: "Chariot de supermarché en 3D",
          "camera-controls": false,
          "disable-zoom": true,
          "interaction-prompt": "none",
          "auto-rotate": false,
          "shadow-intensity": "1",
          "exposure": "1.1",
          "camera-orbit": "35deg 72deg 2.8m",
          "field-of-view": "30deg",
          ar: false
        })}
        <div className="splash-cart-goods" aria-hidden="true">
          <img className="cart-good cart-good--bread" src="https://mint.gg/free-3d-models/png/crusty-bread-loaf.png" alt="" />
          <img className="cart-good cart-good--milk" src="https://mint.gg/free-3d-models/png/milk-carton.png" alt="" />
          <img className="cart-good cart-good--apple" src="https://mint.gg/free-3d-models/png/red-apple.png" alt="" />
          <img className="cart-good cart-good--banana" src="https://mint.gg/free-3d-models/png/yellow-banana.png" alt="" />
        </div>
        <img className="splash-bag-asset splash-bag-asset--one" src="https://mint.gg/free-3d-models/png/paper-shopping-bag.png?v=2026-12-09" alt="" />
        <img className="splash-bag-asset splash-bag-asset--two" src="https://mint.gg/free-3d-models/png/paper-shopping-bag.png?v=2026-12-09" alt="" />
      </section>

      <footer className="splash-loading">
        <div className="loading-spinner" />
        <p>Chargement de votre espace...</p>
        <div className="loading-track"><span /></div>
      </footer>
      <div className="splash-bottom-wave" />
    </main>
  );
}
