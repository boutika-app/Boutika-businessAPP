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
- [x] Flux d'émission des clés de licence côté Créateur : clé aléatoire renforcée, stockage SHA-256, durée et état PENDING (Preview uniquement).
- [x] Persistance serveur de l'entreprise et du premier administrateur ; les identifiants de parcours ne remplacent pas les validations serveur.
- [x] Authentification réelle, sessions HttpOnly/SameSite strict, sessions stockées sous forme de hash, contrôle des permissions et protection serveur du tableau de bord et de l'administration.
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


## Consolidation technique — 23 décembre 2026
- [x] Splash DTECH séquencé : logo puis signature, deux secondes par phase.
- [x] Splash BOUTIKä : préchargement des ressources, animation du chariot retardée à deux secondes, adaptation aux changements de largeur et aux écrans courts.
- [x] Respect de `prefers-reduced-motion` conservé pour les animations principales.
- [x] Compte Créateur déclaré dans Prisma et migration versionnée ; signature de session corrigée pour les adresses e-mail avec points.
- [x] Déconnexion Créateur et invalidation de session après changement de mot de passe.
- [x] Émission des licences renforcée avec 128 bits aléatoires ; activation en ligne existante conservée.
- [x] Limitation persistante des tentatives de connexion (utilisateurs et Créateur), avec empreinte de clé non réversible.
- [x] Session applicative contrôlée côté serveur ; l'accès est refusé si la session, le compte ou la licence ne sont plus valides.
- [x] Permissions attribuées au rôle Administrateur lors de la configuration initiale ; l'espace Infrastructure exige la permission dédiée.
- [x] Gestion des comptes dans l'administration : liste par entreprise, création avec rôle standard, suspension/réactivation, réinitialisation du mot de passe, révocation des sessions et journalisation ; protection contre la suspension du dernier administrateur.
- [x] Modules métier non disponibles désactivés visuellement au tableau de bord au lieu de simuler des interactions.
- [x] Navigation du centre d'administration rendue interactive ; les connecteurs non actifs sont explicitement signalés comme non activés.
- [x] Endpoint de santé étendu pour vérifier réellement la connexion PostgreSQL.
- [x] Workflow CI déclenché également sur la branche de fondation.
- [x] CI GitHub réussie sur le commit applicatif `010efecaae4a41af55329fc4ceb820b8a277835b` : lint, typecheck, tests et build.
- [ ] Comparaison visuelle sur téléphones réels et plusieurs dimensions ; aucune conformité aux 16 maquettes ne sera déclarée sans cette revue.
- [ ] Déploiement Preview des derniers commits après validation CI et disponibilité du quota Vercel.
- [ ] Exécuter et enregistrer les nouvelles migrations sur Preview ; ne pas appliquer à Production sans validation distincte.
- [ ] Tests fonctionnels de bout en bout : création d'entreprise, compte administrateur, gestion des comptes, connexion, émission, activation, expiration et refus hors ligne.
- [ ] Éditeur visuel de rôles personnalisés et permissions granulaires ; les rôles standards sont actuellement attribués par les règles serveur.

## Protection des environnements
- Toutes les modifications de cette phase sont limitées à `feat/boutika-foundation-v1`.
- Les ajustements de schéma ont été ajoutés sous forme de migrations versionnées ; la table de limitation des tentatives a été créée uniquement dans la base Preview.
- La base Production n'a reçu aucune migration ni donnée de test pendant cette phase.
- Aucun déploiement de production ni merge vers la branche de production n'a été lancé. Les pushes GitHub ont déclenché des builds Preview automatiques ; les builds encore en attente ou en cours ont été annulés pour préserver le quota. Aucune version de cette consolidation n'est actuellement confirmée en ligne.
