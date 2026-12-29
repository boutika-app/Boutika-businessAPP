ALTER TABLE "License" ALTER COLUMN "maxDevices" SET DEFAULT 2;
UPDATE "License" SET "maxDevices" = 2 WHERE "maxDevices" = 1 AND "status" IN ('PENDING', 'ACTIVE');
