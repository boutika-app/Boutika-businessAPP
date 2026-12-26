# BOUTIKä — Offline-First, licences et infrastructure

## Règles non négociables
- L'activation initiale d'une licence exige Internet et une validation du serveur central. Une absence de réseau bloque l'activation ; elle ne crée jamais une activation locale provisoire.
- Après activation, le fonctionnement métier est Offline-First : données locales durables, file d'opérations persistante, identifiants d'opérations idempotents et synchronisation à la reconnexion.
- Une révocation de licence ou d'appareil ne peut pas être connue instantanément par un appareil totalement déconnecté. La politique de validité hors ligne doit donc être explicitement définie.
- Les autorisations sont contrôlées côté serveur à chaque mutation ; les permissions locales ne sont qu'une aide UX et ne remplacent jamais le contrôle serveur.

## Infrastructure par défaut
| Usage | Fournisseur initial | Configuration |
| --- | --- | --- |
| Application / déploiements | Vercel | projet BOUTIKä existant |
| Base relationnelle | Neon PostgreSQL | projet boutika-production, base boutika |
| Code et fichiers versionnés | GitHub | dépôt boutika-app/Boutika-businessAPP |
| Domaine | Domaine Vercel actuel | configurable et vérifié |

Les secrets de connexion ne sont jamais stockés dans InfrastructureConfig.publicConfig. credentialRef pointe vers un gestionnaire de secrets externe ou une référence d'environnement chiffrée. Les valeurs secrètes ne sont jamais renvoyées au navigateur.

## Synchronisation
- Chaque appareil possède un identifiant révocable.
- Chaque mutation locale reçoit un operationId stable et unique.
- L'API serveur déduplique les opérations avant application.
- Les opérations conservent leur ordre par appareil ; les conflits sont enregistrés, jamais silencieusement écrasés.
- Les curseurs permettent de reprendre les téléchargements depuis le dernier point confirmé.
- Les tentatives réseau sont rejouables et idempotentes.
- Les données restent cloisonnées par organisation.

## Migration de fournisseur
Une migration suit les étapes : connexion source/cible, contrôle des permissions, sauvegarde, inventaire, transfert, vérification des volumes et contraintes, test applicatif, basculement explicite, surveillance, puis possibilité de retour arrière. Une saisie d'identifiants seule ne garantit pas l'accès : chaque fournisseur doit fournir une autorisation API valide et les droits requis.

## Modèle de données ajouté
- License : empreinte de clé, état, date d'activation, appareil d'activation, limite d'appareils et expiration.
- Device : appareil associé à une organisation/licence/utilisateur, dernière activité et révocation.
- SyncOperation / SyncCursor : file de synchronisation et reprise.
- InfrastructureConfig : configuration non secrète des fournisseurs.
- MigrationJob : état, checklist et validation d'une migration.

## Limites de ce jalon
Le manifeste PWA, le cache de ressources statiques et la file IndexedDB constituent le socle local. Ils ne signifient pas encore que tous les modules métier synchronisent leurs données : chaque module doit être raccordé à l'outbox et à l'API de synchronisation avant d'être déclaré pleinement opérationnel hors ligne.
