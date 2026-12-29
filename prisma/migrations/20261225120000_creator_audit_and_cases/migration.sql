CREATE TABLE "CreatorAuditLog" (
  "id" TEXT NOT NULL,
  "actorEmail" TEXT,
  "action" TEXT NOT NULL,
  "resource" TEXT NOT NULL,
  "resourceId" TEXT,
  "metadata" JSONB,
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CreatorAuditLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CreatorAuditLog_createdAt_idx" ON "CreatorAuditLog"("createdAt");
CREATE INDEX "CreatorAuditLog_resource_resourceId_idx" ON "CreatorAuditLog"("resource", "resourceId");
CREATE INDEX "CreatorAuditLog_actorEmail_createdAt_idx" ON "CreatorAuditLog"("actorEmail", "createdAt");

CREATE TABLE "CreatorCase" (
  "id" TEXT NOT NULL,
  "reference" TEXT NOT NULL,
  "companyName" TEXT NOT NULL,
  "contactName" TEXT,
  "contactEmail" TEXT,
  "contactPhone" TEXT,
  "category" TEXT NOT NULL,
  "priority" TEXT NOT NULL DEFAULT 'NORMAL',
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "subject" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "resolution" TEXT,
  "createdBy" TEXT,
  "updatedBy" TEXT,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,
  "closedAt" TIMESTAMPTZ(6),
  CONSTRAINT "CreatorCase_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CreatorCase_reference_key" ON "CreatorCase"("reference");
CREATE INDEX "CreatorCase_status_priority_createdAt_idx" ON "CreatorCase"("status", "priority", "createdAt");
CREATE INDEX "CreatorCase_companyName_createdAt_idx" ON "CreatorCase"("companyName", "createdAt");
