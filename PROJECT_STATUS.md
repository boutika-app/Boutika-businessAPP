# BOUTIKä — suivi du développement

Dernière mise à jour : 2026-12-23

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
- [x] Parcours de création d'entreprise, configuration du profil, connexion et administration sécurisés.
- [x] API de configuration du profil d'entreprise : identité, secteur, téléphone, adresse, devise et logo.
- [x] Validation en ligne des licences : activation initiale obligatoire, vérification de statut, expiration, suspension, révocation et reprise contrôlée sur le même appareil.
- [x] Authentification utilisateur avec limitation persistante des tentatives, sessions HttpOnly stockées sous forme de hash et contrôle des licences côté serveur.
- [x] Gestion des comptes : création, suspension, réactivation, réinitialisation des mots de passe et révocation des sessions.
- [x] Gestion des rôles personnalisés et permissions granulaires, avec attribution sécurisée aux utilisateurs.
- [x] Tableau de bord dynamique alimenté par les données réelles : produits, catégories, ventes enregistrées, valeur du stock, alertes de seuil et derniers mouvements.
- [x] Catalogue produits : création, modification, archivage, prix, unités, catégories et stock initial.
- [x] Gestion des catégories : création, renommage, suppression avec conservation des produits associés.
- [x] Gestion des stocks : entrées, sorties, retours, ajustements, historique et prévention des sorties supérieures au stock disponible.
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
- Le raccourci DTECH n'accorde aucun privilège : l'espace Créateur exige toujours une session Créateur vérifiée côté serveur.
- Les boutons du centre d'infrastructure sont volontairement désactivés tant que les autorisations API et les connecteurs ne sont pas installés.
- La page `/apercu/quincaillerie` reste une maquette de démonstration ; le tableau de bord `/accueil` et les modules `/produits` et `/stocks` sont protégés et utilisent les données de l'entreprise.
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
- [x] Permissions attribuées au rôle Administrateur lors de la configuration initiale ; les sections d'administration sont filtrées selon les permissions de la session.
- [x] Gestion des comptes dans l'administration : liste par entreprise, création avec rôle standard, suspension/réactivation, réinitialisation du mot de passe, révocation des sessions et journalisation ; protection contre la suspension du dernier administrateur.
- [x] Modules métier non disponibles désactivés visuellement au tableau de bord au lieu de simuler des interactions.
- [x] Navigation du centre d'administration rendue interactive ; les connecteurs non actifs sont explicitement signalés comme non activés.
- [x] Endpoint de santé étendu pour vérifier réellement la connexion PostgreSQL.
- [x] Workflow CI déclenché également sur la branche de fondation.
- [x] CI GitHub réussie sur le commit applicatif `a730dc27336a9c4bdea96442c45c34ee15f931e8` : lint, typecheck, tests et build.
- [ ] Comparaison visuelle sur téléphones réels et plusieurs dimensions ; aucune conformité aux 16 maquettes ne sera déclarée sans cette revue.
- [ ] Déploiement Preview des derniers commits après validation CI et disponibilité du quota Vercel.
- [x] Migrations CreatorAccount, LoginThrottle et Category exécutées et enregistrées dans l'historique Prisma de la base Preview ; la colonne Product.categoryId et ses contraintes sont présentes.
- [x] Aucune donnée commerciale de test créée lors de cette migration ; Preview conserve zéro entreprise et zéro utilisateur.
- [ ] Tests fonctionnels de bout en bout sur une version déployée : création d'entreprise, compte administrateur, gestion des comptes, connexion, émission, activation, expiration et refus hors ligne.
- [x] Éditeur de rôles personnalisés et permissions granulaires ; attribution à un utilisateur et révocation de ses sessions après changement de rôle.

## Protection des environnements
- Toutes les modifications de cette phase sont limitées à `feat/boutika-foundation-v1`.
- Les ajustements de schéma sont versionnés et appliqués uniquement dans la base Neon Preview ; l'historique Prisma est à jour.
- La base Production n'a reçu aucune migration ni donnée de test pendant cette phase.
- Aucun déploiement de production ni merge vers la branche de production n'a été lancé. Le dernier code est sur `feat/boutika-foundation-v1` ; le déploiement Preview reste à effectuer dès que le quota Vercel le permettra. Aucune version de cette consolidation n'est actuellement confirmée en ligne.


## Ajustements UI — 29 décembre 2026
- [x] Réduction de la hauteur des deux choix sur l'écran Licence.
- [x] Logo d'entreprise de connexion dans un cercle plus petit, sans contour carré, avec image entière en object-fit contain.
- [x] Raccourcis du dashboard en trois colonnes compactes.
- [x] En-tête du dashboard assombri en dégradé pétrole et logo de l'entreprise conservé en filigrane visible.
- [x] Navigation basse commune montée au niveau racine pour les pages authentifiées ; fond pétrole profond, icônes et libellés blancs, sélection orange.
- [x] Catalogue produits en trois colonnes compactes, cartes et contrôles avec ombres ; résumé secondaire masqué sur petit écran pour libérer l'espace des produits.
- [x] Action « Supprimer les produits de test » déplacée sous la grille ; elle disparaît automatiquement quand il ne reste plus de produit de démonstration.
- [x] Dix photos de produits de quincaillerie ajoutées au seed et utilisées en repli pour les produits de démonstration sans image enregistrée.
- [ ] Vérification visuelle réelle sur téléphone : confirmer neuf cartes visibles avant défilement et contrôler le chargement des dix photos externes.
- [ ] Vérification CI et déploiement Preview de ce lot ; aucune modification de Production.


## Barre de navigation premium — 29 décembre 2026
- [x] Barre basse commune limitée à cinq positions : Accueil, Ventes, action centrale Vendre, Produits et Plus.
- [x] Scanner QR code déplacé dans le panneau Plus, avec contrôle de permission identique à la page scanner.
- [x] Autres modules secondaires accessibles depuis Plus selon les permissions de l'utilisateur.
- [x] Icônes SVG dessinées pour la navigation, libellés blancs et sélection orange sur fond pétrole foncé.
- [x] Action centrale Vendre sous forme de disque circulaire plat, sans effet sphérique/3D, pour lancer une nouvelle vente.
- [ ] Vérification visuelle et tactile sur téléphone après déploiement Preview.
