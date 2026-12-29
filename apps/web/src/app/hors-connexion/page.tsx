import Link from "next/link";

export default function OfflinePage() {
  return (
    <main className="offline-screen">
      <div className="offline-card">
        <span className="offline-icon" aria-hidden="true">⌁</span>
        <p className="offline-eyebrow">BOUTIKä · MODE HORS CONNEXION</p>
        <h1>Vous êtes temporairement hors ligne.</h1>
        <p>Les écrans déjà chargés restent accessibles. Vos opérations locales seront conservées sur cet appareil et synchronisées lorsque la connexion sera rétablie.</p>
        <Link href="/">Réessayer</Link>
      </div>
    </main>
  );
}
