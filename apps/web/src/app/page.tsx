"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function SplashPage() {
  const router = useRouter();

  useEffect(() => {
    const timer = window.setTimeout(() => router.replace("/connexion"), 3200);
    return () => window.clearTimeout(timer);
  }, [router]);

  return (
    <main className="reference-splash" aria-label="Écran de démarrage BOUTIKä">
      <img
        className="reference-splash__art"
        src="https://raw.githubusercontent.com/boutika-app/Boutika-businessAPP/main/images/mockups/file_0000000013c0820e96e165b72a677e30.png"
        alt="Écran de démarrage illustré de BOUTIKä"
        fetchPriority="high"
      />
      <span className="reference-splash__sr">Chargement de votre espace…</span>
    </main>
  );
}
