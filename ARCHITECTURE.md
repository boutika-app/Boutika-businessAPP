# Architecture technique BOUTIKä

## Choix techniques
- TypeScript strict.
- Next.js App Router : application web responsive et endpoints HTTP.
- PostgreSQL : stockage relationnel et transactions.
- Prisma : schéma, migrations et accès aux données.
- Zod : validation des entrées aux frontières HTTP.
- Vitest : tests unitaires et d'intégration.
- Playwright : tests de parcours et vérifications visuelles.

## Organisation cible
- apps/web/src/app : routes, layouts et composants d'écran
- apps/web/src/components : composants UI réutilisables
- apps/web/src/modules : modules fonctionnels par domaine
- apps/web/src/server/application : cas d'utilisation
- apps/web/src/server/domain : règles métier et contrats
- apps/web/src/server/infrastructure : Prisma, adaptateurs et services externes
- apps/web/src/server/http : handlers, validation et présentation HTTP
- prisma : schéma et migrations
- images/mockups : références visuelles originales

## Principes de conception
1. Un module métier ne dépend pas directement d'un autre module : échanges par contrats applicatifs.
2. Les handlers HTTP valident les données, authentifient l'acteur et délèguent aux cas d'utilisation.
3. Les règles métier ne résident pas dans les composants React.
4. Les montants sont stockés en unités monétaires entières ou Decimal, jamais en flottants binaires.
5. Toute écriture comptable, vente, mouvement de stock ou mouvement de caisse est atomique.
6. L'autorisation est vérifiée sur le serveur pour chaque ressource et chaque action.
7. Les journaux d'audit enregistrent les opérations sensibles sans stocker de secrets.
8. Les données de démonstration ne doivent jamais être présentées comme des données réelles.

## Sécurité
- Hachage des mots de passe avec Argon2id.
- Cookies de session HttpOnly, Secure en production, SameSite approprié.
- Protection CSRF pour les mutations utilisant une session cookie.
- Limitation de débit sur les routes d'authentification.
- Validation Zod côté serveur.
- Secrets exclusivement dans l'environnement, jamais dans Git.
- Permissions minimales et contrôle d'accès systématique côté serveur.

## Devise et localisation
- Langue initiale : français.
- Devise initiale : CDF (FC).
- Fuseau horaire métier configurable par entreprise.
- Les montants, dates et nombres sont formatés selon la locale, sans altérer les valeurs persistées.
