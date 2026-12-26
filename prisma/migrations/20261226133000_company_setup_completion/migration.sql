ALTER TABLE "License" ADD COLUMN IF NOT EXISTS "companySetupCompletedAt" TIMESTAMPTZ(6);

-- Backfill profiles completed before the explicit setup-stage timestamp existed.
UPDATE "License" AS l
SET "companySetupCompletedAt" = COALESCE(o."updatedAt", l."updatedAt")
FROM "Organization" AS o
WHERE o.id = l."organizationId"
  AND l."companySetupCompletedAt" IS NULL
  AND o."sector" IS NOT NULL
  AND o."phone" IS NOT NULL
  AND o."address" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "User" AS u WHERE u."organizationId" = o.id);
