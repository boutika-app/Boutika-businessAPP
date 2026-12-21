import { z } from "zod";

export const productInputSchema = z.object({
  sku: z.string().trim().min(1).max(64),
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().max(1000).optional(),
  category: z.string().trim().min(1).max(80).default("Général"),
  unit: z.string().trim().min(1).max(24).default("pièce"),
  purchasePrice: z.coerce.number().finite().min(0),
  sellingPrice: z.coerce.number().finite().min(0),
  stockQuantity: z.coerce.number().finite().min(0),
  minimumStock: z.coerce.number().finite().min(0).default(0),
}).strict();

export type ProductInput = z.infer<typeof productInputSchema>;

export function isLowStock(stockQuantity: number, minimumStock: number): boolean {
  return stockQuantity <= minimumStock;
}
