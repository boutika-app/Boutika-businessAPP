# BOUTIKä — suivi du développement

Dernière mise à jour : 2026-12-22

## Jalon Fondation v1 — en cours de revue
- [x] Base Neon PostgreSQL du projet provisionnée et connectivité initiale vérifiée.
- [x] Socle PWA : manifeste, enregistrement du service worker et écran hors connexion.
- [x] Cache des ressources statiques de marque et de l'application.
- [x] File locale IndexedDB avec identifiants d'opérations idempotents (socle, pas encore raccordé aux modules métier).
- [x] Modèles Prisma ajoutés pour licences, appareils, opérations de synchronisation, curseurs, infrastructure et migrations.
- [x] Endpoint serveur d'activation de licence avec validation en ligne, empreinte SHA-256 et mise à jour atomique empêchant les activations concurrentes.
- [x] Interface d'activation bloquée hors connexion.
- [x] Centre de présentation de l'infrastructure Vercel / Neon / GitHub.
- [x] Configuration de référence des quatre connexions (Vercel, Neon, GitHub, domaine) enregistrée dans InfrastructureConfig sans secrets.
- [x] Parcours de configuration et connexion, tableau de bord responsive et accès à l'administration.
- [x] Raccourci DTECH à sept clics sur le pied de page de l'écran de configuration et de connexion.
- [x] Générer et appliquer la migration initiale sur Neon : 22 tables, index, contraintes relationnelles et historique Prisma vérifié.
- [ ] Créer et sécuriser le flux d'émission des clés de licence (aucune clé de test n'est créée sur la base de production).
- [ ] Persister la création d'entreprise et d'administrateur en base ; le formulaire actuel d'onboarding conserve encore des données côté navigateur.
- [ ] Authentification réelle, sessions HttpOnly, contrôle des rôles et protection des routes.
- [ ] Connecter la file IndexedDB au moteur et aux API de synchronisation.
- [ ] Connecteurs réels Vercel, Neon et GitHub pour tester, sauvegarder et migrer l'infrastructure.
- [ ] Tests automatisés, build de production et revue responsive sur appareils réels.

## Catalogue de test — quincaillerie
Le seed prépare dix références QNC-001 à QNC-010 en FC (CDF), marquées isDemo=true et avec le lot BOUTIKA-QUINCAILLERIE-DEMO-V1. Le seed exige une organisation existante via DEMO_ORGANIZATION_ID.

## Sécurité et limites de cette version
- L'activation initiale nécessite une requête en ligne au serveur et ne peut pas être effectuée en mode avion.
- Le raccourci de sept clics n'authentifie pas le créateur ; la route créateur reste une porte protégée à configurer.
- Les boutons du centre d'infrastructure sont volontairement désactivés tant que les autorisations API et les connecteurs ne sont pas installés.
- L'aperçu du tableau de bord n'est pas une authentification et ne doit pas être utilisé pour des données commerciales réelles.
- Le socle PWA et la file locale ne suffisent pas à déclarer tous les modules pleinement Offline-First.

## Environnement de prévisualisation
- Branche Neon isolée `boutika-preview`, configurée dans Vercel Preview pour cette branche Git.
- Clé de démonstration réservée à la prévisualisation : `BTA-PREVIEW-2026-ONLY`. Elle n'existe pas dans la base de production.

## Revue visuelle
Les écrans de splash, licence, entreprise, administrateur, connexion, tableau de bord et centre d'administration doivent être comparés aux maquettes originales. Ne déclarer aucune conformité avant comparaison avec les références visuelles.
