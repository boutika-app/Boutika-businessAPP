import { Prisma } from "@prisma/client";

/**
 * Calculates the inventory's weighted-average acquisition cost.
 * All inputs are database decimal-compatible values; the result is rounded
 * to the currency's two fractional digits using half-up rounding.
 */
export function weightedAverageUnitCost(
  currentQuantity: Prisma.Decimal.Value,
  currentUnitCost: Prisma.Decimal.Value,
  incomingQuantity: Prisma.Decimal.Value,
  incomingUnitCost: Prisma.Decimal.Value,
): Prisma.Decimal {
  const stock = new Prisma.Decimal(currentQuantity);
  const oldCost = new Prisma.Decimal(currentUnitCost);
  const received = new Prisma.Decimal(incomingQuantity);
  const newCost = new Prisma.Decimal(incomingUnitCost);
  if (!stock.isFinite() || !oldCost.isFinite() || !received.isFinite() || !newCost.isFinite() || stock.isNegative() || oldCost.isNegative() || received.lte(0) || newCost.isNegative()) {
    throw new Error("INVALID_INVENTORY_COST_INPUT");
  }
  const totalQuantity = stock.plus(received);
  const totalValue = stock.times(oldCost).plus(received.times(newCost));
  return totalValue.dividedBy(totalQuantity).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}
