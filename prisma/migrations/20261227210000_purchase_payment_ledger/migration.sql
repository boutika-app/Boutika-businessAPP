CREATE TABLE "PurchasePayment" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "purchaseId" TEXT NOT NULL,
  "idempotencyKey" TEXT,
  "amount" DECIMAL(18,2) NOT NULL,
  "method" TEXT NOT NULL,
  "reference" TEXT,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PurchasePayment_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PurchasePayment_organizationId_idempotencyKey_key" ON "PurchasePayment"("organizationId","idempotencyKey");
CREATE INDEX "PurchasePayment_organizationId_createdAt_idx" ON "PurchasePayment"("organizationId","createdAt");
CREATE INDEX "PurchasePayment_purchaseId_createdAt_idx" ON "PurchasePayment"("purchaseId","createdAt");
ALTER TABLE "PurchasePayment" ADD CONSTRAINT "PurchasePayment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PurchasePayment" ADD CONSTRAINT "PurchasePayment_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "Purchase"("id") ON DELETE CASCADE ON UPDATE CASCADE;
