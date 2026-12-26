"use client";

import { useEffect, useState } from "react";
import NextImage from "next/image";
import { useRouter } from "next/navigation";

type Stage = "dtech" | "boutika";

function loadSplashImage(url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const image = new window.Image();
    image.decoding = "async";
    let settled = false;
    const timeout = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error(`Splash image timed out: ${url}`));
    }, 6000);
    const finish = async () => {
      if (settled) return;
      try {
        if (typeof image.decode === "function") await image.decode();
        if (settled) return;
        settled = true;
        if (timeout !== undefined) window.clearTimeout(timeout);
        resolve();
      } catch {
        // A loaded image with natural dimensions is still paintable in browsers
        // where decode() rejects after a successful network load.
        if (image.naturalWidth > 0) {
          if (settled) return;
          settled = true;
          if (timeout !== undefined) window.clearTimeout(timeout);
          resolve();
        } else if (!settled) {
          settled = true;
          if (timeout !== undefined) window.clearTimeout(timeout);
          reject(new Error(`Unable to decode splash image: ${url}`));
        }
      }
    };
    image.onload = () => { void finish(); };
    image.onerror = () => {
      if (settled) return;
      settled = true;
      if (timeout !== undefined) window.clearTimeout(timeout);
      reject(new Error(`Unable to load splash image: ${url}`));
    };
    image.src = url;
    if (image.complete && image.naturalWidth > 0) void finish();
  });
}

async function loadSplashImageWithRetry(url: string): Promise<void> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      await loadSplashImage(url);
      return;
    } catch (error) {
      lastError = error;
      if (attempt === 0) await new Promise((resolve) => window.setTimeout(resolve, 250));
    }
  }
  throw lastError instanceof Error ? lastError : new Error(`Splash image unavailable: ${url}`);
}


export default function SplashPage() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("dtech");
  const [assetsReady, setAssetsReady] = useState(false);
  const [readyStage, setReadyStage] = useState<Stage | null>(null);
  const [showCaption, setShowCaption] = useState(false);
  const [cartReady, setCartReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const desktop = window.matchMedia("(min-width: 700px)").matches;
    const criticalAssets = desktop
      ? ["/assets/branding/bck_desk.png", "/assets/branding/dtech-logo.png", "/assets/branding/Boutika_logo_horizontal.png", "/assets/3d/boutika-shopping-cart-3d(1).png"]
      : ["/assets/branding/bck_mobile.png", "/assets/branding/dtech-logo.png", "/assets/branding/boutika_logo_vertical.png", "/assets/3d/boutika-shopping-cart-3d(1).png"];
    const decode = Promise.allSettled(criticalAssets.map(loadSplashImageWithRetry));
    const fallback = new Promise<void>(resolve => window.setTimeout(resolve,2600));
    void Promise.race([decode.then(()=>undefined),fallback]).then(()=>{if(!cancelled)setAssetsReady(true)});
    return()=>{cancelled=true};
  },[]);
  useEffect(()=>{
    if(!assetsReady)return;
    let cancelled=false;
    const captionTimer=stage==="dtech"?window.setTimeout(()=>setShowCaption(true),1900):undefined;
    setReadyStage(stage);setCartReady(true);setShowCaption(false);
    const timer=window.setTimeout(()=>{
      if(cancelled)return;
      if(stage==="dtech")setStage("boutika");
      else router.replace(window.localStorage.getItem("boutika_setup_complete")==="true"&&Boolean(window.localStorage.getItem("boutika_organization_id"))?"/connexion":"/licence");
    },stage==="dtech"?4600:5000);
    return()=>{cancelled=true;window.clearTimeout(timer);if(captionTimer!==undefined)window.clearTimeout(captionTimer)};
  },[assetsReady,stage,router]);

  if (stage === "dtech") {
    return (
      <main className={`dtech-intro ${readyStage === "dtech" ? "splash-assets-ready" : "splash-assets-loading"}`} aria-label="DTECH, une technologie DSQUARE">
        <div className={`splash-background-layer ${readyStage === "dtech" ? "splash-background-layer--ready" : ""}`} aria-hidden="true">
          <picture>
            <source media="(min-width: 700px)" srcSet="/assets/branding/bck_desk.png" />
            <NextImage src="/assets/branding/bck_mobile.png" alt="" fill priority sizes="100vw" />
          </picture>
          <span className="splash-background-shade" />
        </div>
        <section className="dtech-intro__identity">
          <div className="dtech-intro__logo-stage">
            <img className="dtech-intro__logo" src="/assets/branding/dtech-logo.png" alt="DTECH" fetchPriority="high" decoding="async" />
          </div>
          <p className={`dtech-intro__caption ${showCaption ? "is-visible" : ""}`} aria-hidden={!showCaption}>A DTECH Technology</p>
        </section>
      </main>
    );
  }

  return (
    <main className={`startup-screen startup-screen--boutika ${readyStage === "boutika" ? "splash-assets-ready" : "splash-assets-loading"}`} aria-label="Démarrage de BOUTIKä">
      <div className={`splash-background-layer ${readyStage === "boutika" ? "splash-background-layer--ready" : ""}`} aria-hidden="true">
        <picture>
          <source media="(min-width: 700px)" srcSet="/assets/branding/bck_desk.png" />
          <NextImage src="/assets/branding/bck_mobile.png" alt="" fill priority sizes="100vw" />
        </picture>
        <span className="splash-background-shade" />
      </div>
      <header className="boutika-splash-heading">
        <picture className="boutika-splash-logo">
          <source media="(min-width: 700px)" srcSet="/assets/branding/Boutika_logo_horizontal.png" />
          <img src="/assets/branding/boutika_logo_vertical.png" alt="BOUTIKä" fetchPriority="high" decoding="async" />
        </picture>
        <p>Gérez votre boutique<br />en toute simplicité</p>
      </header>
      <section className="boutika-splash-art" aria-label="Animation du chariot BOUTIKä">
        <img className={`boutika-cart-image ${cartReady ? "boutika-cart-image--ready" : ""}`} src="/assets/3d/boutika-shopping-cart-3d(1).png" alt="Chariot de courses BOUTIKä" fetchPriority="high" decoding="async" onLoad={() => setCartReady(true)} onError={() => console.error("BOUTIKä cart artwork failed to load.")} />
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
