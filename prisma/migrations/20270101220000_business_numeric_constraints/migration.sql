-- Enforce non-negative inventory and valid commercial quantities/amounts in PostgreSQL.
-- Existing preview rows were audited before this migration; all checked invalid counts were zero.
ALTER TABLE "Product" ADD CONSTRAINT "Product_stockQuantity_nonnegative" CHECK ("stockQuantity" >= 0);
ALTER TABLE "Product" ADD CONSTRAINT "Product_minimumStock_nonnegative" CHECK ("minimumStock" >= 0);
ALTER TABLE "Product" ADD CONSTRAINT "Product_purchasePrice_nonnegative" CHECK ("purchasePrice" >= 0);
ALTER TABLE "Product" ADD CONSTRAINT "Product_sellingPrice_nonnegative" CHECK ("sellingPrice" >= 0);

ALTER TABLE "SaleItem" ADD CONSTRAINT "SaleItem_quantity_positive" CHECK (quantity > 0);
ALTER TABLE "SaleItem" ADD CONSTRAINT "SaleItem_unitPrice_nonnegative" CHECK ("unitPrice" >= 0);
ALTER TABLE "SaleItem" ADD CONSTRAINT "SaleItem_unitCost_nonnegative" CHECK ("unitCost" >= 0);

ALTER TABLE "PurchaseItem" ADD CONSTRAINT "PurchaseItem_quantity_positive" CHECK (quantity > 0);
ALTER TABLE "PurchaseItem" ADD CONSTRAINT "PurchaseItem_unitCost_nonnegative" CHECK ("unitCost" >= 0);

ALTER TABLE "InvoiceItem" ADD CONSTRAINT "InvoiceItem_quantity_positive" CHECK (quantity > 0);
ALTER TABLE "InvoiceItem" ADD CONSTRAINT "InvoiceItem_unitPrice_nonnegative" CHECK ("unitPrice" >= 0);

ALTER TABLE "Payment" ADD CONSTRAINT "Payment_amount_positive" CHECK (amount > 0);
ALTER TABLE "PurchasePayment" ADD CONSTRAINT "PurchasePayment_amount_positive" CHECK (amount > 0);

ALTER TABLE "CashSession" ADD CONSTRAINT "CashSession_openingFloat_nonnegative" CHECK ("openingFloat" >= 0);
ALTER TABLE "CashSession" ADD CONSTRAINT "CashSession_closingCount_nonnegative" CHECK ("closingCount" IS NULL OR "closingCount" >= 0);
ALTER TABLE "CashTransaction" ADD CONSTRAINT "CashTransaction_amount_positive" CHECK (amount > 0);

ALTER TABLE "JournalLine" ADD CONSTRAINT "JournalLine_single_sided_nonnegative" CHECK (
  debit >= 0 AND credit >= 0 AND ((debit > 0 AND credit = 0) OR (credit > 0 AND debit = 0))
);

ALTER TABLE "RequisitionItem" ADD CONSTRAINT "RequisitionItem_quantities_valid" CHECK (
  "requestedQuantity" > 0 AND "approvedQuantity" >= 0 AND "receivedQuantity" >= 0 AND "receivedQuantity" <= "approvedQuantity"
);
ALTER TABLE "RequisitionItem" ADD CONSTRAINT "RequisitionItem_unitCostEstimate_nonnegative" CHECK ("unitCostEstimate" >= 0);

ALTER TABLE "ProFormaItem" ADD CONSTRAINT "ProFormaItem_quantity_positive" CHECK (quantity > 0);
ALTER TABLE "ProFormaItem" ADD CONSTRAINT "ProFormaItem_unitPrice_nonnegative" CHECK ("unitPrice" >= 0);

ALTER TABLE "PurchaseOrderItem" ADD CONSTRAINT "PurchaseOrderItem_quantity_positive" CHECK (quantity > 0);
ALTER TABLE "PurchaseOrderItem" ADD CONSTRAINT "PurchaseOrderItem_unitPrice_nonnegative" CHECK ("unitPrice" >= 0);
