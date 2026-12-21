# BOUTIKä — suivi du développement

Dernière mise à jour : 2026-12-21

## État vérifié
- [x] Dépôt principal audité et 16 maquettes conservées dans `images/mockups/`.
- [x] Socle Next.js / React / TypeScript, workflow CI et documentation technique présents.
- [x] Modèles initiaux organisation, utilisateurs, rôles, permissions, sessions et audit présents.
- [x] Domaine Produits et Stock ajouté au schéma Prisma.
- [x] Jeu de 10 produits de démonstration réorienté vers une quincaillerie.
- [x] Validation Zod des données produit et tests unitaires de domaine ajoutés.
- [x] Fonction applicative de suppression ciblée des produits de démonstration ajoutée (contrôle d'accès serveur à brancher avant exposition HTTP).
- [ ] Migration/base de données, tests et build à exécuter avec succès.
- [ ] Authentification et contrôle effectif du rôle administrateur à terminer.
- [ ] Interface catalogue connectée à la base et conforme aux maquettes.
- [ ] Parcours de revue visuelle à chaque jalon à mettre en place.

## Catalogue de test — quincaillerie
Le script `pnpm db:seed` prépare dix références QNC-001 à QNC-010 : ciment, fer à béton, tôle galvanisée, clous, peinture, tuyau PVC, robinet, câble électrique, disque à tronçonner et serrure. Les prix et quantités sont des valeurs illustratives en FC (CDF). Chaque produit porte `isDemo=true` et le lot `BOUTIKA-QUINCAILLERIE-DEMO-V1`. Le script exige une organisation existante via `DEMO_ORGANIZATION_ID`.

## Suppression
Les produits de démonstration sont identifiables sans ambiguïté. La suppression d'un produit retire ses mouvements et lignes liées ; les en-têtes de ventes, achats et factures ne sont supprimés que s'ils sont eux-mêmes de démonstration et devenus vides. Le contrôle administrateur devra être vérifié côté serveur avant de rendre le bouton disponible.

## Revue visuelle
Chaque jalon UI doit être présenté à l'utilisateur avec les écrans réalisés, les maquettes sources correspondantes, les différences restantes et le lien d'aperçu réellement accessible. Aucun écran ne doit être déclaré conforme avant comparaison visuelle avec la maquette.

## Prochain jalon
Créer l'écran catalogue Produits/Quincaillerie en version de prévisualisation clairement signalée, puis comparer l'interface aux maquettes officielles avant de brancher les données réelles.
