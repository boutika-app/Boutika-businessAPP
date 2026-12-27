ALTER TABLE "Invoice" ADD COLUMN "saleId" TEXT;
CREATE UNIQUE INDEX "Invoice_saleId_key" ON "Invoice"("saleId");
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE SET NULL ON UPDATE CASCADE;
