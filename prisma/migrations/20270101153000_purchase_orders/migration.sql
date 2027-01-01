CREATE TABLE "PurchaseOrder" (
"id" TEXT NOT NULL,"organizationId" TEXT NOT NULL,"reference" TEXT NOT NULL,"supplierName" TEXT NOT NULL,"supplierPhone" TEXT,"notes" TEXT,"status" TEXT NOT NULL DEFAULT 'DRAFT',"createdById" TEXT NOT NULL,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(3) NOT NULL,CONSTRAINT "PurchaseOrder_pkey" PRIMARY KEY ("id"));
CREATE TABLE "PurchaseOrderItem" (
"id" TEXT NOT NULL,"orderId" TEXT NOT NULL,"description" TEXT NOT NULL,"quantity" DECIMAL(18,3) NOT NULL,"unitPrice" DECIMAL(18,2) NOT NULL,CONSTRAINT "PurchaseOrderItem_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "PurchaseOrder_organizationId_reference_key" ON "PurchaseOrder"("organizationId","reference");
CREATE INDEX "PurchaseOrder_organizationId_createdAt_idx" ON "PurchaseOrder"("organizationId","createdAt");
CREATE INDEX "PurchaseOrderItem_orderId_idx" ON "PurchaseOrderItem"("orderId");
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PurchaseOrderItem" ADD CONSTRAINT "PurchaseOrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "PurchaseOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;
