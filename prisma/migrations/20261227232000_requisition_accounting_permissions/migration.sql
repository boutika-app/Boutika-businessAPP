INSERT INTO "Permission" ("id","key","description") VALUES
  (gen_random_uuid()::text,'requisitions.read','Consulter les demandes de réquisition'),
  (gen_random_uuid()::text,'requisitions.write','Créer, recevoir et annuler les réquisitions'),
  (gen_random_uuid()::text,'requisitions.approve','Approuver ou refuser les réquisitions'),
  (gen_random_uuid()::text,'accounting.write','Saisir les écritures comptables et régularisations')
ON CONFLICT ("key") DO UPDATE SET "description"=EXCLUDED."description";

INSERT INTO "RolePermission" ("roleId","permissionId")
SELECT r."id",p."id"
FROM "Role" r
CROSS JOIN "Permission" p
WHERE r."name"='Administrateur'
  AND p."key" IN ('requisitions.read','requisitions.write','requisitions.approve','accounting.write')
ON CONFLICT ("roleId","permissionId") DO NOTHING;
