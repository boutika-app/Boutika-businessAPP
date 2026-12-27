INSERT INTO "Permission" ("key","description") VALUES
  ('requisitions.read','Consulter les demandes de réquisition'),
  ('requisitions.write','Créer, recevoir et annuler les réquisitions'),
  ('requisitions.approve','Approuver ou refuser les réquisitions'),
  ('accounting.write','Saisir les écritures comptables et régularisations')
ON CONFLICT ("key") DO UPDATE SET "description"=EXCLUDED."description";

INSERT INTO "RolePermission" ("roleId","permissionId")
SELECT r."id",p."id"
FROM "Role" r
CROSS JOIN "Permission" p
WHERE r."name"='Administrateur'
  AND p."key" IN ('requisitions.read','requisitions.write','requisitions.approve','accounting.write')
ON CONFLICT ("roleId","permissionId") DO NOTHING;
