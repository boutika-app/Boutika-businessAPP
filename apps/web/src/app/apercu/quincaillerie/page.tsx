const products = [
  { sku: "QNC-001", name: "Ciment gris 50 kg", category: "Matériaux", unit: "Sac", stock: 120, min: 20, price: "32 000" },
  { sku: "QNC-002", name: "Fer à béton Ø 12 mm", category: "Ferraillage", unit: "Barre", stock: 85, min: 15, price: "22 000" },
  { sku: "QNC-003", name: "Tôle galvanisée 3 m", category: "Couverture", unit: "Pièce", stock: 48, min: 10, price: "31 000" },
  { sku: "QNC-004", name: "Clous de construction", category: "Quincaillerie", unit: "Kg", stock: 32, min: 8, price: "6 000" },
  { sku: "QNC-005", name: "Peinture blanche 20 L", category: "Peinture", unit: "Seau", stock: 18, min: 4, price: "65 000" },
  { sku: "QNC-006", name: "Tuyau PVC Ø 100 mm", category: "Plomberie", unit: "Barre", stock: 40, min: 8, price: "16 000" },
  { sku: "QNC-007", name: "Robinet chromé 1/2 pouce", category: "Plomberie", unit: "Pièce", stock: 26, min: 5, price: "11 500" },
  { sku: "QNC-008", name: "Câble électrique 2,5 mm²", category: "Électricité", unit: "Rouleau", stock: 12, min: 3, price: "82 000" },
  { sku: "QNC-009", name: "Disque à tronçonner 115 mm", category: "Outillage", unit: "Pièce", stock: 75, min: 15, price: "2 500" },
  { sku: "QNC-010", name: "Serrure à cylindre", category: "Serrurerie", unit: "Pièce", stock: 20, min: 5, price: "19 000" },
];

export default function ProductPreviewPage() {
  return (
    <main className="catalog-preview">
      <aside className="catalog-sidebar">
        <div className="catalog-brand"><span className="catalog-brand__icon">B</span><span>BOUTIK<span>ä</span></span></div>
        <p className="catalog-nav-label">MENU PRINCIPAL</p>
        <nav className="catalog-nav">
          <a href="#" className="catalog-nav__item">▦ <span>Tableau de bord</span></a>
          <a href="#" className="catalog-nav__item catalog-nav__item--active">▤ <span>Produits</span></a>
          <a href="#" className="catalog-nav__item">▥ <span>Gestion du stock</span></a>
          <a href="#" className="catalog-nav__item">▣ <span>Ventes / Caisse</span></a>
          <a href="#" className="catalog-nav__item">▧ <span>Achats</span></a>
          <a href="#" className="catalog-nav__item">▨ <span>Facturation</span></a>
          <a href="#" className="catalog-nav__item">◷ <span>Rapports</span></a>
        </nav>
        <div className="catalog-sidebar__bottom"><div className="catalog-avatar">AD</div><div><strong>Administrateur</strong><small>Quincaillerie démo</small></div></div>
      </aside>
      <section className="catalog-main">
        <header className="catalog-topbar"><div><span className="catalog-topbar__crumb">Catalogue</span><span className="catalog-topbar__slash">/</span><strong>Produits</strong></div><div className="catalog-user"><span className="catalog-user__dot" /> Espace démonstration</div></header>
        <div className="catalog-content">
          <div className="catalog-demo-banner"><span>APERÇU DE CONCEPTION</span><p>Cet écran présente le catalogue de démonstration quincaillerie. Les valeurs sont illustratives, pas encore reliées à la base de données.</p></div>
          <div className="catalog-heading"><div><p className="catalog-kicker">GESTION DU CATALOGUE</p><h1>Produits</h1><p className="catalog-subtitle">Gérez vos articles, vos prix et la disponibilité de votre quincaillerie.</p></div><button type="button" className="catalog-add" disabled>＋ Ajouter un produit</button></div>
          <div className="catalog-stats">
            <article className="catalog-stat"><span className="catalog-stat__icon catalog-stat__icon--violet">▤</span><div><small>Total produits</small><strong>10</strong><em>Articles de démonstration</em></div></article>
            <article className="catalog-stat"><span className="catalog-stat__icon catalog-stat__icon--orange">▥</span><div><small>Valeur du stock</small><strong>— FC</strong><em>Calcul après connexion DB</em></div></article>
            <article className="catalog-stat"><span className="catalog-stat__icon catalog-stat__icon--green">✓</span><div><small>En stock</small><strong>10</strong><em>Seuils configurés</em></div></article>
            <article className="catalog-stat"><span className="catalog-stat__icon catalog-stat__icon--red">!</span><div><small>Stock faible</small><strong>0</strong><em>À surveiller</em></div></article>
          </div>
          <section className="catalog-table-card">
            <div className="catalog-table-head"><div><h2>Liste des produits</h2><p>Les 10 références de test orientées quincaillerie</p></div><span className="catalog-count">10 références</span></div>
            <div className="catalog-filters"><input aria-label="Rechercher un produit" placeholder="⌕  Rechercher par nom ou référence…" disabled /><button type="button" disabled>Catégories⌄</button><button type="button" disabled>Filtres</button></div>
            <div className="catalog-table-wrap"><table className="catalog-table"><thead><tr><th>PRODUIT</th><th>CATÉGORIE</th><th>UNITÉ</th><th>STOCK DISPONIBLE</th><th>PRIX DE VENTE</th><th>STATUT</th></tr></thead><tbody>{products.map((p) => <tr key={p.sku}><td><div className="catalog-product"><span className="catalog-product__thumb">{p.category === "Plomberie" ? "⌁" : p.category === "Électricité" ? "ϟ" : p.category === "Peinture" ? "◉" : p.category === "Couverture" ? "▤" : "⚒"}</span><span><strong>{p.name}</strong><small>{p.sku}</small></span></div></td><td>{p.category}</td><td>{p.unit}</td><td><strong>{p.stock}</strong> <span className="catalog-unit">{p.unit.toLowerCase()}s</span></td><td><strong>{p.price} FC</strong></td><td><span className="catalog-status">Disponible</span></td></tr>)}</tbody></table></div>
            <div className="catalog-table-foot">Affichage de 10 produits de démonstration <span>Les actions seront activées après connexion aux services.</span></div>
          </section>
          <p className="catalog-review-note">Écran de revue — prochaine étape : comparaison point par point avec la maquette Produits officielle avant validation du design.</p>
        </div>
      </section>
    </main>
  );
}
