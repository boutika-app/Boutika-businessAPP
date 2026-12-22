"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";

export default function SignInPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [message, setMessage] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("La connexion sera disponible après le raccordement du service d’authentification.");
  }

  return (
    <main className="login-screen">
      <header className="login-brand">
        <picture className="login-brand-logo">
          <source media="(min-width: 700px)" srcSet="/assets/branding/Boutika_logo_horizontal.png" />
          <img src="/assets/branding/boutika_logo_vertical.png" alt="BOUTIKä" />
        </picture>
        <p>Gérez votre boutique, simplifiez votre quotidien !</p>
      </header>

      <section className="login-panel">
        <div className="login-avatar"><img src="/icons/user-round.svg" alt="" /></div>
        <h2>Connexion</h2>
        <p className="login-subtitle">Accédez à votre espace sécurisé</p>
        <form onSubmit={handleSubmit}>
          <label className="login-field">
            <img className="field-icon" src="/icons/user-round.svg" alt="" />
            <input value={identifier} onChange={e => setIdentifier(e.target.value)} name="identifier" type="text" placeholder="Nom d’utilisateur ou Email" autoComplete="username" required />
          </label>
          <label className="login-field">
            <img className="field-icon" src="/icons/lock-keyhole.svg" alt="" />
            <input value={password} onChange={e => setPassword(e.target.value)} name="password" type={showPassword ? "text" : "password"} placeholder="Mot de passe" autoComplete="current-password" required />
            <button className="password-toggle" type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}>
              <img src={showPassword ? "/icons/eye-off.svg" : "/icons/eye.svg"} alt="" />
            </button>
          </label>
          <div className="login-options">
            <label className="remember-label"><input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} /><span>Se souvenir de moi</span></label>
            <Link href="/mot-de-passe-oublie">Mot de passe oublié ?</Link>
          </div>
          <button className="login-submit" type="submit"><span>↪</span> Se connecter</button>
          {message && <p className="login-feedback" role="status">{message}</p>}
        </form>
        <div className="login-divider"><span />Ou se connecter avec<span /></div>
        <div className="social-buttons">
          <button type="button" aria-label="Google"><img src="/icons/google.svg" alt="" /></button>
          <button type="button" aria-label="Facebook"><img src="/icons/facebook.svg" alt="" /></button>
          <button type="button" aria-label="Apple"><img src="/icons/apple.svg" alt="" /></button>
        </div>
        <p className="create-account">Pas encore de compte ? <Link href="/inscription">Créer un compte</Link></p>
      </section>

      <footer className="login-security">
        <p className="login-signature">Built with DSQUARE Technologies _ DTECH&nbsp; by Musagara Daniel</p>
        <p className="login-copyright">Copyright © 2027</p>
      </footer>
    </main>
  );
}
