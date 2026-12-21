"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

function CartMark() {
  return (
    <svg viewBox="0 0 260 180" role="img" aria-label="Chariot BOUTIKä" className="brand-cart">
      <path d="M24 18h25c8 0 13 5 16 13l31 96c3 8 9 12 18 12h86c9 0 16-5 19-14l22-68H79" fill="none" stroke="white" strokeWidth="15" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M103 69h108M112 91h84" stroke="#ff9b00" strokeWidth="14" strokeLinecap="round"/>
      <path d="M16 83h40M4 105h62M36 127h38" stroke="#ff6a00" strokeWidth="13" strokeLinecap="round"/>
      <circle cx="112" cy="157" r="14" fill="white"/><circle cx="196" cy="157" r="14" fill="white"/>
    </svg>
  );
}

function StoreIllustration() {
  return (
    <svg className="splash-store" viewBox="0 0 760 520" role="img" aria-label="Illustration d’une boutique BOUTIKä">
      <defs>
        <linearGradient id="storeWall" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#f7e9ff"/><stop offset="1" stopColor="#9c70df"/></linearGradient>
        <linearGradient id="storeRoof" x1="0" x2="1"><stop stopColor="#ffae00"/><stop offset=".48" stopColor="#ff6b00"/><stop offset="1" stopColor="#5b00d8"/></linearGradient>
        <linearGradient id="storeGlass" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#ffcf65"/><stop offset="1" stopColor="#55206f"/></linearGradient>
        <linearGradient id="storeBase" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#a64cff"/><stop offset="1" stopColor="#230078"/></linearGradient>
        <filter id="storeGlow"><feGaussianBlur stdDeviation="12"/></filter>
      </defs>
      <ellipse cx="380" cy="470" rx="330" ry="25" fill="#ff8dff" opacity=".6" filter="url(#storeGlow)"/>
      <path d="M65 415 245 310 650 330 704 425 380 468Z" fill="#25006d"/>
      <path d="M170 210 430 100 670 205 670 405 170 405Z" fill="url(#storeWall)" stroke="#5b20b5" strokeWidth="8"/>
      <path d="M170 210 430 100 670 205 410 290Z" fill="#4a12b5" stroke="#ff8b00" strokeWidth="8"/>
      <path d="M215 221 430 137 618 216 400 288Z" fill="#21005f" stroke="#f5c4ff" strokeWidth="7"/>
      <path d="M200 285 410 220 650 284 650 390 200 390Z" fill="#2b075a" stroke="#ff7900" strokeWidth="8"/>
      {Array.from({length:5},(_,i)=><g key={i}><path d={`M${220+i*84} ${280-i*13}v110`} stroke="#f5b7ff" strokeWidth="6"/><path d={`M${224+i*84} ${300-i*13}v80`} stroke="url(#storeGlass)" strokeWidth="4"/></g>)}
      <path d="M190 276 430 206 654 267 640 295 420 237 205 307Z" fill="url(#storeRoof)"/>
      <path d="M190 276 430 206 654 267 640 295 420 237 205 307Z" fill="none" stroke="#fff" strokeWidth="5"/>
      <path d="M205 307 420 237 640 295 630 330 420 273 215 340Z" fill="#6b13d8"/>
      {Array.from({length:8},(_,i)=><path key={i} d={`M${220+i*51} ${302-i*8}l25 -8v39q-12 28-25 8Z`} fill={i%2?"#fff":"#5c08ce"}/>)}
      <path d="M280 150h270v62H280Z" fill="#28006d" stroke="#ff8a00" strokeWidth="6"/>
      <text x="415" y="191" textAnchor="middle" fontSize="34" fontWeight="800" fill="white">BOUTIK<tspan fill="#ff9a00">ä</tspan></text>
      <g fill="#ffbb31">{Array.from({length:20},(_,i)=><rect key={i} x={232+(i%5)*80} y={325+Math.floor(i/5)*13} width="13" height="8" rx="2"/>)}</g>
      <path d="M35 355h130l34 82H66Z" fill="#ff8b00"/><path d="M55 354q-5-60 25-60t35 60M104 354q-5-60 25-60t35 60" fill="none" stroke="#32106f" strokeWidth="8"/>
      <path d="M610 375q25-105 75-130M650 390q35-90 90-105M640 400q-8-90-48-130" stroke="#3abf4b" strokeWidth="14" fill="none" strokeLinecap="round"/>
      <path d="M620 396h80l-10 55h-60Z" fill="#e8d5ff" stroke="#fff" strokeWidth="5"/>
      <ellipse cx="380" cy="455" rx="330" ry="37" fill="url(#storeBase)" stroke="#8f36ff" strokeWidth="7"/>
    </svg>
  );
}

export default function SplashPage() {
  const router = useRouter();
  useEffect(() => {
    const timer = window.setTimeout(() => router.replace("/connexion"), 4200);
    return () => window.clearTimeout(timer);
  }, [router]);

  return (
    <main className="splash-screen" aria-label="Démarrage de BOUTIKä">
      <div className="splash-orb splash-orb--top" />
      <div className="splash-orb splash-orb--side" />
      <div className="phone-status"><span>9:41</span><span className="status-icons">▮▮▮　◉　▰</span></div>
      <div className="splash-brand">
        <CartMark />
        <h1>Boutik<span>ä</span></h1>
        <i />
        <p>Gérez votre boutique<br/>en toute simplicité</p>
      </div>
      <div className="splash-art"><StoreIllustration /></div>
      <div className="splash-loading">
        <div className="loading-track"><span /></div>
        <p>Chargement en cours...</p>
        <div className="loading-dots"><b/><b/><b/></div>
      </div>
      <div className="splash-wave" />
    </main>
  );
}
