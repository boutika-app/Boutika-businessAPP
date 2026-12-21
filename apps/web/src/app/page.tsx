import Link from "next/link";

export default function HomePage() {
  return (
    <main className="welcome">
      <div className="welcome__glow welcome__glow--one" aria-hidden="true" />
      <div className="welcome__glow welcome__glow--two" aria-hidden="true" />
      <section className="welcome__content" aria-labelledby="brand">
        <div className="brand-mark" aria-hidden="true">B</div>
        <p className="eyebrow">GESTION COMMERCIALE</p>
        <h1 id="brand">BOUTIK<span>ä</span></h1>
        <p className="welcome__lead">
          Votre activité, vos ventes et votre stock réunis dans un seul espace.
        </p>
        <Link className="primary-link" href="/connexion">
          Accéder à mon espace <span aria-hidden="true">→</span>
        </Link>
        <p className="welcome__foot">Simple. Clair. Maîtrisé.</p>
      </section>
      <footer className="welcome__footer">© {new Date().getFullYear()} BOUTIKä</footer>
    </main>
  );
}
