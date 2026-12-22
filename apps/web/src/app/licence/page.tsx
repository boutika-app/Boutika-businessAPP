"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { OnboardingShell } from "../../components/onboarding-shell";

function getDeviceKey() {
  const existing = window.localStorage.getItem("boutika_device_key");
  if (existing) return existing;
  const created = window.crypto.randomUUID();
  window.localStorage.setItem("boutika_device_key", created);
  return created;
}

export default function LicencePage() {
  const router = useRouter();
  const [mode, setMode] = useState<"new" | "existing">("new");
  const [license, setLicense] = useState("");
  const [error, setError] = useState("");
  const [online, setOnline] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  async function next(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!navigator.onLine) {
      setOnline(false);
      setError("Une connexion Internet est obligatoire pour activer une licence. Connectez-vous puis réessayez.");
      return;
    }
    if (!license.trim()) {
      setError("Saisissez votre clé de licence pour continuer.");
      return;
    }

    setBusy(true);
    try {
      const response = await fetch("/api/licences/activate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ licenseKey: license.trim(), deviceKey: getDeviceKey() })
      });
      const result = await response.json() as { activated?: boolean; message?: string; error?: string };
      if (!response.ok || !result.activated) {
        setError(result.error || "L'activation n'a pas pu être confirmée par le serveur central.");
        return;
      }
      window.localStorage.setItem("boutika_license_activated", "true");
      window.localStorage.setItem("boutika_setup_mode", mode);
      router.push("/entreprise");
    } catch {
      setError("Le serveur de licences est inaccessible. Aucune activation hors ligne n'a été effectuée.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <OnboardingShell step={1} title="Activez votre espace" subtitle="L'activation est vérifiée en temps réel auprès du serveur central.">
      <form className="onboarding-form" onSubmit={next}>
        <div className="onboarding-choice-grid">
          <button type="button" className={mode === "new" ? "onboarding-choice selected" : "onboarding-choice"} onClick={() => setMode("new")}><strong>Nouvelle entreprise</strong><small>Créer un nouvel espace commercial</small></button>
          <button type="button" className={mode === "existing" ? "onboarding-choice selected" : "onboarding-choice"} onClick={() => setMode("existing")}><strong>Licence existante</strong><small>Activer une licence déjà attribuée</small></button>
        </div>
        <label className="onboarding-label" htmlFor="license">Clé de licence</label>
        <input id="license" className="onboarding-input" value={license} onChange={event => setLicense(event.target.value)} placeholder="Ex. BTA-XXXX-XXXX-XXXX" autoComplete="off" required />
        <p className="onboarding-hint">L'activation initiale exige une connexion Internet et une validation du serveur de licences. Le mode hors connexion sera disponible après activation.</p>
        <p className={online ? "license-network license-network--online" : "license-network license-network--offline"}><span />{online ? "Connexion Internet détectée" : "Aucune connexion Internet — activation bloquée"}</p>
        {error && <p className="onboarding-error" role="alert">{error}</p>}
        <button className="onboarding-primary" type="submit" disabled={busy || !online}>{busy ? "Vérification en cours…" : "Vérifier et activer"} <span>→</span></button>
      </form>
    </OnboardingShell>
  );
}
