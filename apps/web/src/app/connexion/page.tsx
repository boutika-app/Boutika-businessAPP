"use client";
import { FormEvent, useState } from "react";

export default function SignInPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("La connexion sera disponible après le raccordement du service d’authentification.");
  }

  return (
    <main className="login-screen">
      <header className="login-brand">
        <div className="company-logo-slot" role="img" aria-label="Emplacement réservé au logo de l'entreprise">
          <span>LOGO DE L’ENTREPRISE</span>
        </div>
      </header>

      <section className="login-panel">
        <h2>Bienvenue</h2>
        <p className="login-subtitle">Bienvenue dans votre espace de connexion</p>
        <form onSubmit={handleSubmit}>
          <label className="login-field">
            <img className="field-icon" src="/icons/user-round.svg" alt="" />
            <input value={identifier} onChange={e => setIdentifier(e.target.value)} name="identifier" type="text" placeholder="Pseudo" autoComplete="username" required />
          </label>
          <label className="login-field">
            <img className="field-icon" src="/icons/lock-keyhole.svg" alt="" />
            <input value={password} onChange={e => setPassword(e.target.value)} name="password" type={showPassword ? "text" : "password"} placeholder="Mot de passe" autoComplete="current-password" required />
            <button className="password-toggle" type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}>
              <img src={showPassword ? "/icons/eye-off.svg" : "/icons/eye.svg"} alt="" />
            </button>
          </label>
          <button className="login-submit" type="submit"><span>↪</span> Se connecter</button>
          {message && <p className="login-feedback" role="status">{message}</p>}
        </form>
      </section>

      <footer className="login-security">
        <p className="login-signature">Built with DSQUARE Technologies _ DTECH  by Musagara Daniel</p>
        <p className="login-copyright">Copyright © 2027</p>
      </footer>
    </main>
  );
}
