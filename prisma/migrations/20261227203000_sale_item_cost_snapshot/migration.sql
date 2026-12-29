ALTER TABLE "SaleItem" ADD COLUMN "unitCost" DECIMAL(18,2);
UPDATE "SaleItem" AS item SET "unitCost" = product."purchasePrice" FROM "Product" AS product WHERE product."id" = item."productId";
ALTER TABLE "SaleItem" ALTER COLUMN "unitCost" SET DEFAULT 0;
ALTER TABLE "SaleItem" ALTER COLUMN "unitCost" SET NOT NULL;
