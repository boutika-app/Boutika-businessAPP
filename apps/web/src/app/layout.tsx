import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BOUTIKä — Gestion commerciale",
  description: "La gestion claire et maîtrisée de votre activité commerciale.",
  applicationName: "BOUTIKä",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
