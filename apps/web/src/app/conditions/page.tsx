import Link from "next/link";
export const metadata = { title: "Conditions d’utilisation | BOUTIKä" };
const clauses = [
  ["1. Objet", "BOUTIKä est une application de gestion commerciale destinée à aider les entreprises à suivre leurs ventes, achats, produits, stocks, comptes et documents."],
  ["2. Comptes et sécurité", "Chaque utilisateur doit conserver ses identifiants confidentiels et utiliser son propre compte. L’administrateur de l’entreprise est responsable de l’attribution des rôles et permissions."],
  ["3. Licence", "L’accès aux fonctionnalités est soumis à une licence valide et au nombre d’appareils autorisés. L’activation initiale nécessite une connexion Internet. La licence et sa durée sont consultables dans Paramètres."],
  ["4. Exactitude des données", "L’entreprise est responsable de l’exactitude des informations saisies, notamment ses coordonnées, identifiants légaux, prix, opérations et documents commerciaux."],
  ["5. Utilisation hors connexion", "Certaines fonctions peuvent être utilisées hors connexion. Les données locales doivent être synchronisées dès qu’une connexion est disponible."],
  ["6. Usage autorisé", "Il est interdit de tenter d’accéder à un compte, une entreprise ou une infrastructure sans autorisation, de contourner les permissions ou d’utiliser l’application à des fins illicites."],
  ["7. Évolution du service", "Les fonctionnalités peuvent évoluer pour améliorer la sécurité et la fiabilité. Les opérations sensibles doivent rester traçables et respecter les droits de l’utilisateur."],
];
export default function ConditionsPage() {
  return <main className="module-screen"><header className="module-header"><Link href="/accueil">← Retour à l’application</Link><div><strong>BOUTIKä</strong><span>Conditions d’utilisation</span></div></header><section className="module-content"><p className="module-kicker">DOCUMENT D’UTILISATION · VERSION 1.0</p><h1>Conditions d’utilisation</h1><p className="module-subtitle">Ces règles encadrent l’utilisation de l’application BOUTIKä.</p><div className="terms-content">{clauses.map(([title, description]) => <section key={title}><h2>{title}</h2><p>{description}</p></section>)}</div><p className="terms-note">Ce texte présente les règles d’utilisation de l’application. Il ne remplace pas un contrat commercial ou un avis juridique propre à votre entreprise.</p></section></main>;
}
