"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";

function CartLogo() {
  return <svg viewBox="0 0 120 86" aria-hidden="true"><path d="M10 12h13l13 47h51l13-36H31" fill="none" stroke="white" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/><path d="M42 34h42M45 45h32" stroke="#ff9700" strokeWidth="5" strokeLinecap="round"/><circle cx="43" cy="70" r="7" fill="white"/><circle cx="80" cy="70" r="7" fill="white"/><path d="M4 55Q-2 31 22 23M95 16Q119 7 106 0" fill="none" stroke="#ff8a00" strokeWidth="5" strokeLinecap="round"/></svg>;
}

function ShopBackdrop() {
  return <svg className="login-shop-art" viewBox="0 0 900 850" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="shopBg" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#16002f"/><stop offset=".55" stopColor="#351064"/><stop offset="1" stopColor="#08051f"/></linearGradient><linearGradient id="shelfLight" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#ffca6b"/><stop offset="1" stopColor="#7c3695"/></linearGradient></defs>
    <rect width="900" height="850" fill="url(#shopBg)"/>
    <path d="M340 0h560v850H340Z" fill="#16102d"/>
    <path d="M365 65h535M365 255h535M365 445h535M365 635h535" stroke="#8d6ba5" strokeWidth="17"/>
    {Array.from({length:4},(_,row)=>Array.from({length:12},(_,col)=><g key={row+"-"+col}><rect x={375+col*44} y={85+row*190} width={30+(col%3)*3} height={120+(col%2)*18} rx="5" fill={["#f2a32d","#2175c5","#ed563e","#e9d7b7","#4c9c9a"][((row+col)%5)]}/><rect x={378+col*44} y={93+row*190} width="23" height="18" rx="3" fill="#fff3d2" opacity=".65"/></g>))}
    <path d="M0 0h430v850H0Z" fill="#20065a" opacity=".82"/>
    <path d="M0 0h220Q130 170 0 250Z" fill="#7c18ff" opacity=".8"/>
    <path d="M0 590Q180 470 390 610L500 850H0Z" fill="#7d2be7" opacity=".45"/>
    <path d="M340 0Q255 210 290 470T370 850" fill="none" stroke="#9b4aff" strokeWidth="5" opacity=".18"/>
  </svg>;
}

export default function SignInPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [message, setMessage] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("L’interface est prête. Le service d’authentification sera connecté à la prochaine étape.");
  }

  return (
    <main className="login-screen">
      <ShopBackdrop />
      <div className="login-violet-shape" />
      <div className="phone-status phone-status--login"><span>9:41</span><span className="status-icons">▮▮▮　◉　100▰</span></div>
      <header className="login-brand">
        <CartLogo />
        <h1>Boutique <span>Pro</span></h1>
        <p>Gérez votre boutique,<br/>simplifiez votre quotidien !</p>
        <i />
      </header>
      <section className="login-panel">
        <div className="login-avatar"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="20" r="12" fill="white"/><path d="M10 56c0-13 9-21 22-21s22 8 22 21" fill="white"/></svg></div>
        <h2>Connexion</h2>
        <p className="login-subtitle">Accédez à votre espace sécurisé</p>
        <form onSubmit={handleSubmit}>
          <label className="login-field"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7" r="4"/><path d="M3 21v-2a9 9 0 0 1 18 0v2Z"/></svg><input value={username} onChange={e=>setUsername(e.target.value)} name="username" type="text" placeholder="Nom d’utilisateur ou Email" autoComplete="username" required /></label>
          <label className="login-field"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="12" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/></svg><input value={password} onChange={e=>setPassword(e.target.value)} name="password" type={showPassword?"text":"password"} placeholder="Mot de passe" autoComplete="current-password" required /><button type="button" className="password-eye" onClick={()=>setShowPassword(v=>!v)} aria-label={showPassword?"Masquer le mot de passe":"Afficher le mot de passe"}>{showPassword?"◉":"◎"}</button></label>
          <div className="login-options"><label className="remember-label"><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)}/><span>Se souvenir de moi</span></label><Link href="/mot-de-passe-oublie">Mot de passe oublié ?</Link></div>
          <button className="login-submit" type="submit"><span>↪</span> Se connecter</button>
          {message && <p className="login-feedback" role="status">{message}</p>}
        </form>
        <div className="login-divider"><span/>Ou se connecter avec<span/></div>
        <div className="social-buttons"><button type="button" aria-label="Google">G</button><button type="button" aria-label="Facebook">f</button><button type="button" aria-label="Apple">●</button></div>
        <p className="create-account">Pas encore de compte ? <Link href="/inscription">Créer un compte</Link></p>
      </section>
      <footer className="login-security"><span className="security-lock">♙</span><p>Vos données sont en sécurité<small>Une gestion fiable et sécurisée</small></p><span className="security-store">▤</span></footer>
    </main>
  );
}
