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
    setMessage("Le service de connexion sera activé avec le backend.");
  }

  return (
    <main className="login-screen">
      <div className="login-photo" aria-hidden="true" />
      <div className="login-shade" aria-hidden="true" />
      <div className="device-status login-status" aria-hidden="true"><span>9:41</span><span>▮▮▮ ◉ 100▰</span></div>
      <div className="login-top-glow" />
      <header className="login-brand">
        <div className="login-brand-mark"><img src="/icons/shopping-cart.svg" alt="" /><span /></div>
        <div>
          <h1>BOUTIK<span>ä</span></h1>
          <p>Gestion des ventes et de votre boutique</p>
        </div>
      </header>

      <section className="login-panel">
        <div className="login-avatar"><img src="/icons/user-round.svg" alt="" /></div>
        <h2>Connexion</h2>
        <p className="login-subtitle">Accédez à votre espace sécurisé</p>
        <form onSubmit={handleSubmit}>
          <label className="login-field">
            <img className="field-icon" src="/icons/user-round.svg" alt="" />
            <input value={identifier} onChange={event => setIdentifier(event.target.value)} name="identifier" type="text" placeholder="Nom d’utilisateur ou Email" autoComplete="username" required />
          </label>
          <label className="login-field">
            <img className="field-icon" src="/icons/lock-keyhole.svg" alt="" />
            <input value={password} onChange={event => setPassword(event.target.value)} name="password" type={showPassword ? "text" : "password"} placeholder="Mot de passe" autoComplete="current-password" required />
            <button className="password-toggle" type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}><img src={showPassword ? "/icons/eye-off.svg" : "/icons/eye.svg"} alt="" /></button>
          </label>
          <div className="login-options">
            <label className="remember-label"><input type="checkbox" checked={remember} onChange={event => setRemember(event.target.checked)} /><span>Se souvenir de moi</span></label>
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
        <img className="security-shield" src="/icons/shield-check.svg" alt="" />
        <p>Vos données sont en sécurité<small>Une gestion fiable et sécurisée</small></p>
        <img className="security-store-icon" src="/icons/store.svg" alt="" />
      </footer>
    </main>
  );
}
