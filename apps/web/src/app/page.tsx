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
    <main className="splash-screen" aria-label="Démarrage de BOUTIKä">
      <div className="device-status" aria-hidden="true"><span>9:41</span><span>▮▮▮ ◉ ▰</span></div>
      <div className="splash-curve splash-curve--one" />
      <div className="splash-curve splash-curve--two" />
      <header className="splash-heading">
        <div className="splash-mark"><img src="/icons/shopping-cart.svg" alt="" /><span className="mark-swoosh" /></div>
        <h1>BOUTIK<span>ä</span></h1>
        <p>Gérez votre boutique<br />en toute simplicité</p>
        <i className="brand-underline" />
      </header>

      <section className="splash-scene" aria-label="Illustration d’une boutique">
        <div className="floating-tile floating-tile--stats">▥</div>
        <div className="floating-tile floating-tile--users">♧</div>
        <div className="floating-tile floating-tile--box">◇</div>
        <div className="store-scene">
          <div className="store-roof"><span>BOUTIKä</span></div>
          <div className="store-awning"><i /><i /><i /><i /><i /><i /><i /></div>
          <div className="store-front">
            <div className="store-door" />
            <div className="store-window"><span /><span /><span /></div>
            <div className="store-shelf" />
          </div>
          <div className="store-side" />
          <div className="store-ground" />
          <div className="store-plant store-plant--left">♣</div>
          <div className="store-plant store-plant--right">♣</div>
        </div>
        <div className="scene-cart"><img src="/icons/shopping-cart.svg" alt="" /></div>
        <div className="scene-bag scene-bag--orange">B</div>
        <div className="scene-bag scene-bag--violet">B</div>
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
