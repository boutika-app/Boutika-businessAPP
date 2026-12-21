# BOUTIKä — suivi du développement

Dernière mise à jour : 2026-12-21

## État du dépôt
- [x] Dépôt principal audité : boutika-app/Boutika-businessAPP.
- [x] Les 16 maquettes PNG originales sont présentes dans images/mockups/ (16 fichiers vérifiés dans l'arbre Git).
- [x] Le dépôt source boutika-app/Boutika-max est conservé intact.
- [x] Socle Next.js + React + TypeScript créé.
- [x] Architecture modulaire documentée.
- [x] Schéma initial PostgreSQL/Prisma : organisations, utilisateurs, rôles, permissions, sessions et audit.
- [x] Environnement PostgreSQL local via Docker Compose.
- [x] Première page d'accueil et route de connexion préparées.
- [x] Endpoint de santé API et test automatisé écrits.
- [ ] Installation des dépendances et exécution effective des tests/build.
- [ ] Analyse visuelle détaillée des 16 maquettes, écran par écran.
- [ ] Authentification réelle, sessions sécurisées et permissions serveur.
- [ ] Première tranche complète : démarrage, connexion et tableau de bord.

## Périmètre fonctionnel obligatoire
1. Splash / démarrage
2. Authentification
3. Tableau de bord
4. Ventes / point de vente (POS)
5. Produits
6. Stock
7. Comptabilité
8. Achats
9. Réquisitions
10. Facturation
11. Journal des ventes
12. Rapports
13. Clients
14. Fournisseurs
15. Utilisateurs et permissions
16. Caisse

## Règles non négociables
- Interface en français ; devise initiale : FC (CDF).
- Les 16 PNG sont les références graphiques officielles. Ne pas les remplacer par des maquettes inventées.
- Ne pas reproduire la barre d'état mobile simulée (heure, réseau, Wi-Fi, batterie) dans l'interface applicative.
- Chaque action visible doit être reliée à un comportement réel.
- Les contrôles d'accès sont appliqués côté serveur.
- Les opérations commerciales et financières doivent être transactionnelles et persistées.
- Chaque tranche inclut interface, logique métier, persistance/API et tests.
- Mise à jour de ce fichier à chaque étape vérifiable.

## Architecture retenue
Monolithe modulaire TypeScript : Next.js (interface et API HTTP), PostgreSQL, Prisma. Les couches présentation, application, domaine et infrastructure restent séparées. Cette base réduit la complexité opérationnelle initiale tout en permettant d'extraire des services si la charge l'exige.

## Prochaine étape
Analyser les 16 maquettes pour établir les spécifications écran par écran, puis finaliser le flux d'authentification avec hachage Argon2id, sessions HttpOnly, validation, limitation de débit et tests d'intégration.
