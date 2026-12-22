"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { CreatorAccessTrigger } from "../../components/creator-access-trigger";

export default function SignInPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [companyLogo, setCompanyLogo] = useState("");
  const [companyName, setCompanyName] = useState("");

  useEffect(() => {
    try {
      const company = JSON.parse(sessionStorage.getItem("boutika_company") || "{}");
      if (typeof company.logo === "string") setCompanyLogo(company.logo);
      if (typeof company.name === "string") setCompanyName(company.name);
    } catch {}
  }, []);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("Le service d’authentification sécurisé sera activé avant l’ouverture commerciale. Utilisez l’aperçu pour examiner l’interface.");
  }

  return (
    <main className="login-screen">
      <div className="login-shade" aria-hidden="true" />
      <header className="login-brand">
        <div className="company-logo-slot" role="img" aria-label="Logo de l'entreprise">
          {companyLogo ? <img src={companyLogo} alt={"Logo " + companyName} /> : <span>{companyName || "LOGO DE L’ENTREPRISE"}</span>}
        </div>
      </header>
      <section className="login-panel">
        <h2>Bienvenue</h2>
        <p className="login-subtitle">Connectez-vous à votre espace BOUTIKä</p>
        <form onSubmit={handleSubmit}>
          <label className="login-field">
            <img className="field-icon" src="/icons/user-round.svg" alt="" />
            <input value={identifier} onChange={event => setIdentifier(event.target.value)} name="identifier" type="text" placeholder="Nom d'utilisateur" autoComplete="username" required />
          </label>
          <label className="login-field">
            <img className="field-icon" src="/icons/lock-keyhole.svg" alt="" />
            <input value={password} onChange={event => setPassword(event.target.value)} name="password" type={showPassword ? "text" : "password"} placeholder="Mot de passe" autoComplete="current-password" required />
            <button className="password-toggle" type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}>
              <img src={showPassword ? "/icons/eye-off.svg" : "/icons/eye.svg"} alt="" />
            </button>
          </label>
          <button className="login-submit" type="submit"><span>↪</span> Se connecter</button>
          {message && <p className="login-feedback" role="status">{message}</p>}
        </form>
        <div className="login-preview">
          <span>APERÇU DE CONCEPTION</span>
          <p>Parcourez le tableau de bord et l’espace d’administration en mode présentation.</p>
          <Link href="/accueil?mode=preview">Ouvrir l’aperçu de l’espace <b>→</b></Link>
        </div>
      </section>
      <footer className="login-security">
        <CreatorAccessTrigger><span className="login-signature">Built with DSQUARE Technologies _ DTECH  by Musagara Daniel</span></CreatorAccessTrigger>
        <p className="login-copyright">Copyright © 2027</p>
      </footer>
    </main>
  );
}
