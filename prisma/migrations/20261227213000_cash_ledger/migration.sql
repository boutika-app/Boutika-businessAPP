CREATE TYPE "CashTransactionType" AS ENUM ('OPENING','SALE_RECEIPT','PAYMENT_RECEIPT','EXPENSE','CASH_IN','CASH_OUT','CLOSING_ADJUSTMENT');

CREATE TABLE "CashSession" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "openedById" TEXT NOT NULL,
  "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "openingFloat" DECIMAL(18,2) NOT NULL,
  "closedById" TEXT,
  "closedAt" TIMESTAMP(3),
  "closingCount" DECIMAL(18,2),
  "note" TEXT,
  CONSTRAINT "CashSession_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "CashTransaction" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "sessionId" TEXT NOT NULL,
  "actorUserId" TEXT,
  "type" "CashTransactionType" NOT NULL,
  "amount" DECIMAL(18,2) NOT NULL,
  "method" TEXT NOT NULL DEFAULT 'CASH',
  "reference" TEXT,
  "description" TEXT,
  "paymentId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CashTransaction_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "CashSession_organizationId_openedAt_idx" ON "CashSession"("organizationId","openedAt");
CREATE INDEX "CashSession_organizationId_closedAt_idx" ON "CashSession"("organizationId","closedAt");
CREATE INDEX "CashTransaction_organizationId_createdAt_idx" ON "CashTransaction"("organizationId","createdAt");
CREATE INDEX "CashTransaction_sessionId_createdAt_idx" ON "CashTransaction"("sessionId","createdAt");
CREATE UNIQUE INDEX "CashTransaction_paymentId_key" ON "CashTransaction"("paymentId");
ALTER TABLE "CashSession" ADD CONSTRAINT "CashSession_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CashSession" ADD CONSTRAINT "CashSession_openedById_fkey" FOREIGN KEY ("openedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CashTransaction" ADD CONSTRAINT "CashTransaction_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CashTransaction" ADD CONSTRAINT "CashTransaction_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "CashSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CashTransaction" ADD CONSTRAINT "CashTransaction_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
