import Link from "next/link";
export const metadata = { title: "Aide | BOUTIKä" };
const topics = [
  ["Démarrer", "Configurez les informations de l’entreprise et vérifiez que la licence est active. Le compte administrateur peut ensuite créer les comptes de l’équipe."],
  ["Comptes et permissions", "Chaque membre utilise son propre identifiant. Les rubriques disponibles dépendent du rôle et des permissions attribuées par l’administrateur."],
  ["Factures", "Renseignez le logo, les coordonnées et les identifiants légaux dans Paramètres > Entreprise."],
  ["Connexion et synchronisation", "Certaines opérations sont disponibles hors connexion. Une connexion Internet reste nécessaire pour l’activation initiale de la licence et la synchronisation."],
];
export default function AidePage() {
  return <main className="module-screen"><header className="module-header"><Link href="/accueil">← Retour à l’application</Link><div><strong>BOUTIKä</strong><span>Centre d’aide</span></div></header><section className="module-content"><p className="module-kicker">ASSISTANCE</p><h1>Comment pouvons-nous vous aider ?</h1><p className="module-subtitle">Quelques repères pour utiliser et configurer votre espace de gestion.</p><div className="help-topic-grid">{topics.map(([title, description]) => <article key={title}><h2>{title}</h2><p>{description}</p></article>)}</div><p className="help-footer">Pour les réglages, ouvrez <Link href="/parametres">Paramètres</Link>. Consultez également les <Link href="/conditions">conditions d’utilisation</Link>.</p></section></main>;
}
