import { describe, expect, it } from "vitest";
import { isLowStock, productInputSchema } from "./product";

describe("productInputSchema", () => {
  it("accepts a valid product and applies defaults", () => {
    const result = productInputSchema.parse({
      sku: "ART-001",
      name: "Riz parfumé",
      purchasePrice: "18000",
      sellingPrice: "22000",
      stockQuantity: "12",
    });
    expect(result.category).toBe("Général");
    expect(result.unit).toBe("pièce");
    expect(result.sellingPrice).toBe(22000);
  });

  it("rejects negative prices and quantities", () => {
    expect(productInputSchema.safeParse({
      sku: "ART-002",
      name: "Huile végétale",
      purchasePrice: -1,
      sellingPrice: 10,
      stockQuantity: 2,
    }).success).toBe(false);
  });

  it("rejects unexpected fields", () => {
    expect(productInputSchema.safeParse({
      sku: "ART-003",
      name: "Savon",
      purchasePrice: 1,
      sellingPrice: 2,
      stockQuantity: 3,
      isDemo: true,
    }).success).toBe(false);
  });
});

describe("isLowStock", () => {
  it("flags stock at or below the alert threshold", () => {
    expect(isLowStock(5, 5)).toBe(true);
    expect(isLowStock(4, 5)).toBe(true);
    expect(isLowStock(6, 5)).toBe(false);
  });
});
