ALTER TABLE "Product" ADD COLUMN "imageUrl" TEXT;

ALTER TABLE "Sale" ADD COLUMN "idempotencyKey" TEXT;
CREATE UNIQUE INDEX "Sale_organizationId_idempotencyKey_key" ON "Sale"("organizationId", "idempotencyKey");
CREATE INDEX "Sale_organizationId_createdAt_idx" ON "Sale"("organizationId", "createdAt");

ALTER TABLE "Purchase" ADD COLUMN "idempotencyKey" TEXT;
ALTER TABLE "Purchase" ADD COLUMN "supplierName" TEXT;
CREATE UNIQUE INDEX "Purchase_organizationId_idempotencyKey_key" ON "Purchase"("organizationId", "idempotencyKey");
CREATE INDEX "Purchase_organizationId_createdAt_idx" ON "Purchase"("organizationId", "createdAt");
