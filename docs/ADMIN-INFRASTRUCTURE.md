# Centre d'administration — infrastructure

Le centre d'administration doit proposer des vues séparées pour les licences, les documents PDF, les appareils, la synchronisation, les sauvegardes, les fournisseurs et les migrations.

## Fournisseurs initiaux
- Vercel : application, projets, déploiements et domaines.
- Neon : projet PostgreSQL, branches, bases, sauvegardes et connexions.
- GitHub : dépôt, branches, releases et fichiers versionnés.
- Fournisseur personnalisé : URL, protocole, méthode d'authentification et test de santé.

## Garde-fous
- Authentification créateur distincte du simple geste des sept clics.
- Contrôle d'accès côté serveur et journalisation de chaque action administrative.
- Secrets chiffrés et masqués ; aucune clé dans les journaux ou les réponses client.
- Test de connexion avant sauvegarde de la configuration.
- Aucune migration destructive sans sauvegarde vérifiée et confirmation explicite.
- Validation post-transfert et procédure de retour arrière.
- Configuration active versionnée ; un changement n'est appliqué qu'après validation.

La configuration initiale est préremplie avec les fournisseurs du projet actuel. Le tableau de bord ne doit pas prétendre pouvoir administrer un compte externe tant que son connecteur/API et ses autorisations ne sont pas effectivement connectés.
