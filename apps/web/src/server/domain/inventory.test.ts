import { describe, expect, it, vi } from "vitest";
import { receiveStock } from "./inventory";

describe("receiveStock", () => {
  it("updates stock, weighted cost and movement as one transaction unit", async () => {
    const tx = {
      product: {
        findFirst: vi.fn().mockResolvedValue({
          id: "product-1", stockQuantity: { toString: () => "10" },
          purchasePrice: { toString: () => "100" }, isDemo: false,
        }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      stockMovement: { create: vi.fn().mockResolvedValue({ id: "movement-1" }) },
    };
    const result = await receiveStock(tx as never, {
      organizationId: "org-1", productId: "product-1", quantity: 10,
      unitCost: 150, isDemo: false, note: "Achat ACH-001",
    });
    expect(result).toEqual({ id: "movement-1" });
    expect(tx.product.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: { stockQuantity: { increment: 10 }, purchasePrice: expect.objectContaining({}) },
    }));
    expect(tx.stockMovement.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ organizationId: "org-1", productId: "product-1", quantity: 10, type: "PURCHASE" }),
    }));
  });

  it("rejects a product from a different demo/data mode", async () => {
    const tx = {
      product: { findFirst: vi.fn().mockResolvedValue({ id: "p", stockQuantity: "1", purchasePrice: "1", isDemo: true }) },
    };
    await expect(receiveStock(tx as never, {
      organizationId: "org-1", productId: "p", quantity: 1, unitCost: 2, isDemo: false, note: "Test",
    })).rejects.toThrow("PRODUCT_MODE_MISMATCH");
  });
});
