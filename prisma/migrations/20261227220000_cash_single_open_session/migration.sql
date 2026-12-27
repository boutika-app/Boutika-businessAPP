DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "CashSession"
    WHERE "closedAt" IS NULL
    GROUP BY "organizationId"
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Several open cash sessions exist for at least one organization; reconcile them before applying this migration.';
  END IF;
END $$;

CREATE UNIQUE INDEX "CashSession_one_open_per_organization"
ON "CashSession" ("organizationId")
WHERE "closedAt" IS NULL;
