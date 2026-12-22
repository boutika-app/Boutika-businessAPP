import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BOUTIKä — Gestion commerciale",
    short_name: "BOUTIKä",
    description: "Gestion commerciale, stocks et ventes, même hors connexion.",
    start_url: "/",
    display: "standalone",
    background_color: "#12072a",
    theme_color: "#26104b",
    lang: "fr",
    icons: [{ src: "/assets/branding/boutika_logo_vertical.png", sizes: "512x512", type: "image/png", purpose: "any" }]
  };
}
