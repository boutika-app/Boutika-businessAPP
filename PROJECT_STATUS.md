# BOUTIKä — suivi du développement

Dernière mise à jour : 2026-12-21

## État vérifié
- [x] Dépôt principal audité.
- [x] 16 maquettes PNG originales présentes dans `images/mockups/`.
- [x] Socle Next.js / React / TypeScript, workflow CI et documentation technique présents.
- [x] Modèles initiaux organisation, utilisateurs, rôles, permissions, sessions et audit présents.
- [x] Domaine Produits et Stock ajouté au schéma Prisma.
- [x] Relations de lignes de vente, achat et facture vers les produits prévues avec suppression en cascade des lignes dépendantes.
- [x] Script idempotent de 10 produits de démonstration et mouvements de stock initiaux ajouté.
- [ ] Exécution locale de Prisma, migration, tests et build à confirmer.
- [ ] API Produits sécurisée par authentification et permissions administrateur.
- [ ] Interface Produits et Stock conforme aux maquettes.
- [ ] Analyse visuelle détaillée des 16 maquettes.

## Jeu de démonstration
Le script `pnpm db:seed` crée ou actualise dix références DEMO-001 à DEMO-010 dans l'organisation désignée par `DEMO_ORGANIZATION_ID`. Chaque produit porte `isDemo=true` et `demoBatch=BOUTIKA-DEMO-V1`. Un mouvement initial de stock marqué démonstration est créé une seule fois par produit. Le script refuse de fonctionner sans organisation existante.

## Règle de suppression
Les lignes de vente, d'achat et de facture référant un produit sont supprimées avec ce produit au niveau relationnel ; les en-têtes d'opérations restent conservés pour ne pas effacer une opération contenant d'autres produits. Les mouvements de stock du produit sont supprimés avec lui. L'API de suppression ne sera exposée qu'après contrôle serveur du rôle administrateur et vérification que le produit est bien un produit de démonstration ou qu'une suppression autorisée est explicitement gérée.

## Prochain jalon
Terminer le module Produits/Stock : validations métier, API sécurisée, interface, tests et vérification CI.
