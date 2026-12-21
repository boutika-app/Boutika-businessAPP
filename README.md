# BOUTIKä

Application professionnelle de gestion commerciale, conçue en français et configurée initialement pour le franc congolais (CDF / FC).

## État du projet
Consulter PROJECT_STATUS.md pour les étapes vérifiées et ARCHITECTURE.md pour les décisions techniques.

## Références UI officielles
Les 16 écrans de référence sont conservés sans modification dans images/mockups/. Ils guident la réalisation des interfaces. La barre d'état système simulée dans les captures ne fait pas partie de l'application.

## Stack initiale
Next.js, React, TypeScript, PostgreSQL et Prisma.

## Démarrage local
1. Installer Node.js LTS et pnpm.
2. Copier .env.example vers .env et configurer PostgreSQL.
3. Installer les dépendances avec pnpm install.
4. Générer le client Prisma avec pnpm prisma generate.
5. Appliquer les migrations avec pnpm prisma migrate dev.
6. Démarrer avec pnpm dev.

Aucun compte, mot de passe ou jeu de données de démonstration n'est préconfiguré.
