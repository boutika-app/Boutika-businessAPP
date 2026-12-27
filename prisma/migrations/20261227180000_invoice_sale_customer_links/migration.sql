ALTER TABLE "Invoice" ADD COLUMN "saleId" TEXT;
ALTER TABLE "Invoice" ADD COLUMN "customerId" TEXT;
CREATE UNIQUE INDEX "Invoice_organizationId_saleId_key" ON "Invoice"("organizationId","saleId");
CREATE INDEX "Invoice_customerId_idx" ON "Invoice"("customerId");
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;