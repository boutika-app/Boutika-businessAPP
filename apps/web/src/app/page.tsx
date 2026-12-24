"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Stage = "dtech" | "boutika";

function loadSplashImage(url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    const finish = async () => {
      try {
        if (typeof image.decode === "function") await image.decode();
        resolve();
      } catch {
        // A loaded image with natural dimensions is still paintable in browsers
        // where decode() rejects after a successful network load.
        if (image.naturalWidth > 0) resolve();
        else reject(new Error(`Unable to decode splash image: ${url}`));
      }
    };
    image.onload = () => { void finish(); };
    image.onerror = () => reject(new Error(`Unable to load splash image: ${url}`));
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

async function waitForSplashAssets(stage: Stage): Promise<void> {
  const desktop = window.matchMedia("(min-width: 700px)").matches;
  const background = desktop ? "/assets/branding/bck_desk.png" : "/assets/branding/bck_mobile.png";
  const logo = stage === "dtech"
    ? "/assets/branding/dtech-logo.png"
    : desktop ? "/assets/branding/Boutika_logo_horizontal.png" : "/assets/branding/boutika_logo_vertical.png";

  // Only the scene background and the stage logo are critical to opening the
  // splash. The cart is prepared separately and must never hold the whole scene.
  await Promise.all([background, logo].map(loadSplashImageWithRetry));
}
export default function SplashPage() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("dtech");
  const [readyStage, setReadyStage] = useState<Stage | null>(null);
  const [showCaption, setShowCaption] = useState(false);\n  const [cartReady, setCartReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    let captionTimer: number | undefined;

    setReadyStage(null);
    setShowCaption(false);\n    setCartReady(false);

    const prepareAndStart = async () => {
      try {
        await waitForSplashAssets(stage);
        if (cancelled) return;

        // Start the visual sequence only after the full stage is ready.
        setReadyStage(stage);
        if (stage === "dtech") {
          captionTimer = window.setTimeout(() => setShowCaption(true), 2000);
        }

        const displayDuration = stage === "dtech" ? 4000 : 5000;
        timer = window.setTimeout(() => {
          if (stage === "dtech") {
            setStage("boutika");
          } else {
            router.replace(
              window.localStorage.getItem("boutika_setup_complete") === "true" &&
              Boolean(window.localStorage.getItem("boutika_organization_id"))
                ? "/connexion"
                : "/licence",
            );
          }
        }, displayDuration);
      } catch (error) {
        // Do not advance to another splash with missing artwork.
        console.error("BOUTIKä splash assets could not be prepared:", error);
      }
    };

    void prepareAndStart();


    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
      if (captionTimer !== undefined) window.clearTimeout(captionTimer);
    };
  }, [stage, router]);\n\n  useEffect(() => {\n    // Warm the animated artwork while the first splash is on screen.\n    void loadSplashImageWithRetry("/assets/3d/boutika-shopping-cart-3d(1).png").catch((error) => {\n      console.warn("BOUTIKä cart artwork is unavailable:", error);\n    });\n  }, []);

  if (stage === "dtech") {
    return (
      <main className={`dtech-intro ${readyStage === "dtech" ? "splash-assets-ready" : "splash-assets-loading"}`} aria-label="DTECH, une technologie DSQUARE">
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
    <main className={`startup-screen startup-screen--boutika ${readyStage === "boutika" ? "splash-assets-ready" : "splash-assets-loading"}`} aria-label="Démarrage de BOUTIKä">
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
