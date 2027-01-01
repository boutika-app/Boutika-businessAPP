import type { Metadata } from "next";
import "./globals.css";
import "./foundation.css";
import "./sales-products-reference.css";
import { ServiceWorkerRegister } from "../components/service-worker-register";
import { OfflineSyncRegister } from "../components/offline-sync-register";
import { MainBottomNav } from "../components/main-bottom-nav";

export const metadata: Metadata = {
  title: "BOUTIKä — Gestion commerciale",
  description: "La gestion claire et maîtrisée de votre activité commerciale, en ligne et hors connexion.",
  applicationName: "BOUTIKä",
  manifest: "/manifest.webmanifest",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <head>
        <meta name="theme-color" content="#061d27" />
        <link rel="preload" as="image" href="/assets/branding/bck_mobile.png" fetchPriority="high" />
        <link rel="preload" as="image" href="/assets/branding/dtech-logo.png" fetchPriority="high" />
        <link rel="preload" as="image" href="/assets/branding/boutika_logo_vertical.png" fetchPriority="high" />
        <link rel="preload" as="image" href="/assets/3d/boutika-shopping-cart-3d(1).png" fetchPriority="high" />
        <link rel="preload" as="image" href="/assets/branding/bck_desk.png" media="(min-width: 700px)" />
        <link rel="preload" as="image" href="/assets/branding/Boutika_logo_horizontal.png" media="(min-width: 700px)" />
      </head>
      <body>
        <ServiceWorkerRegister />
        <OfflineSyncRegister />
        {children}
        <MainBottomNav />
      </body>
    </html>
  );
}
