import type { Metadata } from "next";
import "./globals.css";
import "./foundation.css";
import { ServiceWorkerRegister } from "../components/service-worker-register";

export const metadata: Metadata = {
  title: "BOUTIKä — Gestion commerciale",
  description: "La gestion claire et maîtrisée de votre activité commerciale, en ligne et hors connexion.",
  applicationName: "BOUTIKä",
  manifest: "/manifest.webmanifest",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body>
        <ServiceWorkerRegister />
        {children}
      </body>
    </html>
  );
}
