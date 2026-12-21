# BOUTIKä — sources des ressources visuelles du splash

Les visuels ci-dessous sont des ressources 3D externes utilisées directement par la page d'accueil. Ils ne proviennent jamais des captures d'écran de référence.

## Ressources

- Boutique 3D : https://mint.gg/free-3d-models/png/corner-grocery-store.png?v=2026-12-02
- Chariot 3D (GLB) : https://cdn.mint.gg/owned-artifacts/798c34e71c362ae125c15e32c7abe9b0f02ba312508bfdc377e41ff2c2350c63
- Sac de courses 3D : https://mint.gg/free-3d-models/png/paper-shopping-bag.png?v=2026-12-09
- Pain 3D : https://mint.gg/free-3d-models/png/crusty-bread-loaf.png
- Lait 3D : https://mint.gg/free-3d-models/png/milk-carton.png
- Pomme 3D : https://mint.gg/free-3d-models/png/red-apple.png
- Banane 3D : https://mint.gg/free-3d-models/png/yellow-banana.png

## Licence

Mint indique que ces modèles et rendus sont publiés sous CC0 1.0 Universal, utilisables gratuitement à des fins commerciales, sans attribution obligatoire. Vérifier la fiche de chaque ressource avant toute redistribution séparée.

## Intégration technique actuelle

Les ressources sont chargées depuis leurs URL d'origine (elles ne sont pas encore copiées dans le dépôt). Le chariot est affiché avec Google <model-viewer> 4.4.0. Une connexion réseau est donc nécessaire pour charger ces ressources. Pour une livraison autonome hors ligne, les fichiers devront être rapatriés dans `apps/web/public/assets/3d/` et les URL remplacées par des chemins locaux.
