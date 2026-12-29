CREATE TYPE "RequisitionStatus" AS ENUM ('DRAFT','SUBMITTED','APPROVED','REJECTED','RECEIVED','CANCELLED');

CREATE TABLE "Requisition" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "reference" TEXT NOT NULL,
  "status" "RequisitionStatus" NOT NULL DEFAULT 'DRAFT',
  "reason" TEXT,
  "notes" TEXT,
  "requestedById" TEXT NOT NULL,
  "approvedById" TEXT,
  "approvedAt" TIMESTAMP(3),
  "receivedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Requisition_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "RequisitionItem" (
  "id" TEXT NOT NULL,
  "requisitionId" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "requestedQuantity" DECIMAL(18,3) NOT NULL,
  "approvedQuantity" DECIMAL(18,3) NOT NULL DEFAULT 0,
  "receivedQuantity" DECIMAL(18,3) NOT NULL DEFAULT 0,
  "unitCostEstimate" DECIMAL(18,2) NOT NULL DEFAULT 0,
  "note" TEXT,
  CONSTRAINT "RequisitionItem_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Requisition_organizationId_reference_key" ON "Requisition"("organizationId","reference");
CREATE INDEX "Requisition_organizationId_status_createdAt_idx" ON "Requisition"("organizationId","status","createdAt");
CREATE INDEX "Requisition_requestedById_createdAt_idx" ON "Requisition"("requestedById","createdAt");
CREATE UNIQUE INDEX "RequisitionItem_requisitionId_productId_key" ON "RequisitionItem"("requisitionId","productId");
CREATE INDEX "RequisitionItem_productId_idx" ON "RequisitionItem"("productId");

ALTER TABLE "Requisition" ADD CONSTRAINT "Requisition_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Requisition" ADD CONSTRAINT "Requisition_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Requisition" ADD CONSTRAINT "Requisition_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "RequisitionItem" ADD CONSTRAINT "RequisitionItem_requisitionId_fkey" FOREIGN KEY ("requisitionId") REFERENCES "Requisition"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RequisitionItem" ADD CONSTRAINT "RequisitionItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
