"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function SplashPage() {
  const router = useRouter();
  useEffect(() => {
    const timer = window.setTimeout(() => router.replace("/connexion"), 3600);
    return () => window.clearTimeout(timer);
  }, [router]);

  return (
    <main className="splash-screen splash-faithful" aria-label="Démarrage de BOUTIKä">
      <div className="device-status" aria-hidden="true"><span>9:41</span><span>▮▮▮ ◉ ▰</span></div>
      <div className="splash-curve splash-curve--one" />
      <div className="splash-curve splash-curve--two" />
      <header className="splash-heading">
        <div className="splash-mark splash-brand-mark">
          <img src="/icons/shopping-cart.svg" alt="" />
          <span className="mark-swoosh" />
        </div>
        <h1>BOUTIK<span>ä</span></h1>
        <p>Gérez votre boutique<br />en toute simplicité</p>
        <i className="brand-underline" />
      </header>

      <section className="splash-scene splash-asset-scene" aria-label="Boutique commerciale et chariot de courses en 3D">
        <div className="floating-tile floating-tile--stats"><img src="/icons/chart-no-axes-column-increasing.svg" alt="" /></div>
        <div className="floating-tile floating-tile--users"><img src="/icons/users-round.svg" alt="" /></div>
        <div className="floating-tile floating-tile--box"><img src="/icons/package.svg" alt="" /></div>
        <div className="splash-store-asset">
          <img src="https://images.stockcake.com/public/b/c/3/bc354265-fc87-4ff2-8b73-f78cc45442af_large/pastel-mini-market-stockcake.jpg" alt="Maquette 3D d'une boutique commerciale miniature avec rayonnages et vitrines" />
        </div>
        <div className="splash-cart-asset">
          <img src="https://images.stockcake.com/public/8/2/2/82272a73-4ab5-4a54-a6ee-e18163c1c773_medium/colorful-shopping-abundance-stockcake.jpg" alt="Chariot de courses 3D rempli de marchandises colorées" />
        </div>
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
