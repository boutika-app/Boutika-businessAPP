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
    <main className="login-screen login-screen--refined">
      <div className="login-shelves" aria-hidden="true" />
      <div className="login-violet-veil" aria-hidden="true" />
      <div className="device-status login-status" aria-hidden="true"><span>9:41</span><span>▮▮▮ ◉ 100▰</span></div>

      <header className="login-brand login-brand--refined">
        <div className="login-brand-mark">
          <span className="login-cart-drawing" aria-hidden="true">🛒</span>
          <i />
        </div>
        <div className="login-brand-copy">
          <h1>BOUTIK<span>ä</span></h1>
          <p>Gérez votre boutique, simplifiez votre quotidien !</p>
        </div>
      </header>

      <section className="login-panel login-panel--refined">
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
          <button className="login-submit" type="submit">Se connecter <span>→</span></button>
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
      <footer className="login-credit">Built with <strong>DSQUARE Technologies</strong> by Musagara Daniel</footer>
    </main>
  );
}
