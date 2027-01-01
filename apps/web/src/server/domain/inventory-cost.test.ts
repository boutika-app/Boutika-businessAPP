import { describe, expect, it } from "vitest";
import { weightedAverageUnitCost } from "./inventory-cost";

describe("weightedAverageUnitCost", () => {
  it("weights the incoming cost by the received quantity", () => {
    expect(weightedAverageUnitCost("10", "100", "10", "150").toFixed(2)).toBe("125.00");
  });

  it("uses the incoming cost when the previous stock is empty", () => {
    expect(weightedAverageUnitCost("0", "0", "3", "12.345").toFixed(2)).toBe("12.35");
  });

  it("rejects negative stock and zero incoming quantities", () => {
    expect(() => weightedAverageUnitCost("-1", "10", "1", "10")).toThrow("INVALID_INVENTORY_COST_INPUT");
    expect(() => weightedAverageUnitCost("1", "10", "0", "10")).toThrow("INVALID_INVENTORY_COST_INPUT");
  });
});
