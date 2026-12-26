# Architecture technique BOUTIKä

## Choix
- TypeScript strict, Next.js App Router, PostgreSQL, Prisma, Zod et Vitest.
- Monolithe modulaire avec séparation présentation, application, domaine, infrastructure et HTTP.
- Devise initiale : FC (CDF), langue : français.

## Domaines
- Organisation et accès : organisations, utilisateurs, rôles, permissions, sessions, audit.
- Catalogue : produits, SKU unique par organisation, prix Decimal, unités, seuils de stock.
- Stock : mouvements traçables (initial, achat, vente, ajustement, retour).
- Commerce : en-têtes de ventes, achats et factures avec lignes liées aux produits.

## Données de démonstration
Les produits de test portent explicitement `isDemo=true` et un identifiant de lot. Le seed est idempotent et ne s'exécute que pour une organisation existante indiquée par `DEMO_ORGANIZATION_ID`. Les produits de test doivent être supprimables par un administrateur. La suppression d'un produit retire ses lignes dépendantes et mouvements de stock, mais préserve les en-têtes d'opérations qui pourraient contenir d'autres produits.

## Sécurité et intégrité
- Hachage des mots de passe par scrypt avec sel aléatoire et comparaison en temps constant ; sessions HttpOnly/SameSite strict, jetons stockés sous forme de hash et vérifiés côté serveur.
- Autorisations contrôlées côté serveur pour chaque mutation.
- Validation Zod aux frontières HTTP.
- Montants en Decimal, jamais en flottants binaires.
- Opérations commerciales et financières atomiques.
- Audit des opérations sensibles, sans secrets.
- Aucune route destructive accessible sans authentification et permission explicite.
