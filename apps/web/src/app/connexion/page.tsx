import Link from "next/link";

export default function SignInPage() {
  return (
    <main className="signin">
      <header className="signin__header">
        <Link href="/" className="wordmark">BOUTIK<span>ä</span></Link>
        <span className="signin__secure">Espace professionnel</span>
      </header>
      <section className="signin__panel">
        <p className="eyebrow">BIENVENUE</p>
        <h1>Connectez-vous</h1>
        <p className="signin__intro">Retrouvez votre espace de gestion commerciale.</p>
        <form className="signin__form" action="#" aria-label="Formulaire de connexion">
          <label htmlFor="email">Adresse e-mail</label>
          <input id="email" name="email" type="email" autoComplete="username" placeholder="nom@entreprise.com" required />
          <label htmlFor="password">Mot de passe</label>
          <input id="password" name="password" type="password" autoComplete="current-password" placeholder="Votre mot de passe" required />
          <p className="signin__notice">Le service d’authentification sera activé dans la prochaine étape. Aucun identifiant fictif n’est proposé.</p>
          <button type="button" disabled>Connexion — activation en cours</button>
        </form>
        <Link href="/" className="back-link">← Retour à l’accueil</Link>
      </section>
    </main>
  );
}
