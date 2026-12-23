"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Stage = "dtech" | "boutika";

function loadImage(url: string): Promise<void> {
  return new Promise((resolve) => {
    const image = new Image();
    const finish = () => resolve();
    image.onload = async () => {
      try {
        if (typeof image.decode === "function") await image.decode();
      } catch {
        // The image is loaded; decoding support varies by browser.
      }
      finish();
    };
    image.onerror = finish;
    image.src = url;
    if (image.complete && image.naturalWidth > 0) finish();
  });
}

async function prepareSplashAssets(urls: string[]) {
  // Never hold the user indefinitely if a slow connection cannot fetch an asset.
  await new Promise<void>((resolve) => {
    const timeout = window.setTimeout(resolve, 12000);
    void Promise.all(urls.map(loadImage)).then(() => {
      window.clearTimeout(timeout);
      resolve();
    });
  });
}

export default function SplashPage() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("dtech");
  const [readyStage, setReadyStage] = useState<Stage | null>(null);
  const [showCaption, setShowCaption] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    let captionTimer: number | undefined;
    setReadyStage(null);
    setShowCaption(false);

    const background = window.matchMedia("(min-width: 700px)").matches
      ? "/assets/branding/bck_desk.png"
      : "/assets/branding/bck_mobile.png";

    const viewportQuery = window.matchMedia("(min-width: 700px)");
    const isDesktop = viewportQuery.matches;
    const assets =
      stage === "dtech"
        ? [background, "/assets/branding/dtech-logo.png"]
        : [
            background,
            isDesktop
              ? "/assets/branding/Boutika_logo_horizontal.png"
              : "/assets/branding/boutika_logo_vertical.png",
            "/assets/3d/boutika-shopping-cart-3d(1).png",
          ];

    const preloadForViewport = () => {
      const desktop = viewportQuery.matches;
      const nextBackground = desktop ? "/assets/branding/bck_desk.png" : "/assets/branding/bck_mobile.png";
      const nextAssets = stage === "dtech" ? [nextBackground, "/assets/branding/dtech-logo.png"] : [nextBackground, desktop ? "/assets/branding/Boutika_logo_horizontal.png" : "/assets/branding/boutika_logo_vertical.png", "/assets/3d/boutika-shopping-cart-3d(1).png"];
      void prepareSplashAssets(nextAssets);
    };
    viewportQuery.addEventListener("change", preloadForViewport);
    void prepareSplashAssets(assets).then(() => {
      if (cancelled) return;
      setReadyStage(stage);
      if (stage === "dtech") captionTimer = window.setTimeout(() => setShowCaption(true), 2000);
      // The display duration starts only once this screen's visual assets are ready.
      const displayDuration = stage === "dtech" ? 4000 : 5000;
      timer = window.setTimeout(() => {
        if (stage === "dtech") setStage("boutika");
        else router.replace(window.localStorage.getItem("boutika_setup_complete") === "true" && Boolean(window.localStorage.getItem("boutika_organization_id")) ? "/connexion" : "/licence");
      }, displayDuration);
    });

    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
      if (captionTimer !== undefined) window.clearTimeout(captionTimer);
      viewportQuery.removeEventListener("change", preloadForViewport);
    };
  }, [stage, router]);

  if (stage === "dtech") {
    return (
      <main className={`dtech-intro ${readyStage === "dtech" ? "splash-assets-ready" : ""}`} aria-label="DTECH, une technologie DSQUARE">
        <section className="dtech-intro__identity">
          <div className="dtech-intro__logo-stage">
            <img className="dtech-intro__logo" src="/assets/branding/dtech-logo.png" alt="DTECH" fetchPriority="high" decoding="async" />
          </div>
          {showCaption && <p className="dtech-intro__caption">A DTECH Technology</p>}
        </section>
      </main>
    );
  }

  return (
    <main className={`startup-screen startup-screen--boutika ${readyStage === "boutika" ? "splash-assets-ready" : ""}`} aria-label="Démarrage de BOUTIKä">
      <header className="boutika-splash-heading">
        <picture className="boutika-splash-logo">
          <source media="(min-width: 700px)" srcSet="/assets/branding/Boutika_logo_horizontal.png" />
          <img src="/assets/branding/boutika_logo_vertical.png" alt="BOUTIKä" fetchPriority="high" decoding="async" />
        </picture>
        <p>Gérez votre boutique<br />en toute simplicité</p>
      </header>
      <section className="boutika-splash-art" aria-label="Animation du chariot BOUTIKä">
        <img className="boutika-cart-image" src="/assets/3d/boutika-shopping-cart-3d(1).png" alt="Chariot de courses BOUTIKä" fetchPriority="high" decoding="async" />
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
