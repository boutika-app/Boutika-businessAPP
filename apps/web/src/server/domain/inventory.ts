import { Prisma } from "@prisma/client";
import { weightedAverageUnitCost } from "./inventory-cost";

type ReceiveStockInput = {
  organizationId: string;
  productId: string;
  quantity: number;
  unitCost: number;
  isDemo: boolean;
  note: string;
};

/**
 * Applies a merchandise receipt atomically: updates on-hand quantity,
 * recalculates weighted-average cost, and appends the stock ledger movement.
 * The caller must invoke this inside the same transaction as its purchase or
 * requisition document.
 */
export async function receiveStock(tx: Prisma.TransactionClient, input: ReceiveStockInput) {
  if (!Number.isFinite(input.quantity) || input.quantity <= 0 || !Number.isFinite(input.unitCost) || input.unitCost < 0) {
    throw new Error("INVALID_STOCK_RECEIPT");
  }
  const product = await tx.product.findFirst({
    where: { id: input.productId, organizationId: input.organizationId, status: "ACTIVE" },
    select: { id: true, stockQuantity: true, purchasePrice: true, isDemo: true },
  });
  if (!product) throw new Error("PRODUCT_NOT_FOUND");
  if (product.isDemo !== input.isDemo) throw new Error("PRODUCT_MODE_MISMATCH");

  const weightedUnitCost = weightedAverageUnitCost(
    product.stockQuantity,
    product.purchasePrice,
    input.quantity,
    input.unitCost,
  );
  const updated = await tx.product.updateMany({
    where: {
      id: product.id,
      organizationId: input.organizationId,
      status: "ACTIVE",
      stockQuantity: product.stockQuantity,
      purchasePrice: product.purchasePrice,
    },
    data: {
      stockQuantity: { increment: input.quantity },
      purchasePrice: weightedUnitCost,
    },
  });
  if (updated.count !== 1) throw new Error("STOCK_CHANGED");

  return tx.stockMovement.create({
    data: {
      organizationId: input.organizationId,
      productId: product.id,
      type: "PURCHASE",
      isDemo: input.isDemo,
      quantity: input.quantity,
      unitCost: input.unitCost,
      note: input.note,
    },
  });
}
