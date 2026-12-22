"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function SplashPage() {
  const router = useRouter();
  useEffect(() => {
    const timer = window.setTimeout(() => router.replace("/connexion"), 4800);
    return () => window.clearTimeout(timer);
  }, [router]);

  return <main className="splash-screen" aria-label="Démarrage de BOUTIKä">
    <div className="device-status" aria-hidden="true"><span>9:41</span><span>▮▮▮ ◉ ▰</span></div>
    <div className="splash-orbit splash-orbit-a"/><div className="splash-orbit splash-orbit-b"/>
    <header className="splash-heading">
      <div className="splash-mark"><span className="brand-bag">▱</span><span className="brand-cart">🛒</span><i/></div>
      <h1>BOUTIK<span>ä</span></h1>
      <p>Gérez votre boutique<br/>en toute simplicité</p><i className="brand-underline"/>
    </header>
    <section className="splash-scene" aria-label="Boutique et chariot BOUTIKä">
      <div className="floating-tile floating-tile--stats">▥</div>
      <div className="floating-tile floating-tile--users">♟</div>
      <div className="floating-tile floating-tile--box">◇</div>
      <div className="splash-platform"/>
      <img className="splash-store-asset" src="/assets/3d/boutika-store-3d(1).png" alt="Illustration 3D de boutique"/>
      <img className="splash-cart-asset" src="/assets/3d/boutika-shopping-cart-3d(1).png" alt="Chariot de courses rouge"/>
      <div className="splash-spark splash-spark-one"/><div className="splash-spark splash-spark-two"/>
    </section>
    <footer className="splash-loading"><div className="loading-spinner"/><p>Chargement de votre espace...</p><div className="loading-track"><span/></div></footer>
    <div className="splash-bottom-wave"/>
  </main>;
}
