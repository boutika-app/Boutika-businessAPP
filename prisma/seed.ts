import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const demoProducts = [
  { sku: "DEMO-001", name: "Riz parfumé 5 kg", category: "Alimentation", unit: "sac", purchasePrice: "18000", sellingPrice: "22000", stockQuantity: "35", minimumStock: "5" },
  { sku: "DEMO-002", name: "Huile végétale 1 L", category: "Alimentation", unit: "bouteille", purchasePrice: "3200", sellingPrice: "4000", stockQuantity: "60", minimumStock: "10" },
  { sku: "DEMO-003", name: "Sucre blanc 1 kg", category: "Alimentation", unit: "paquet", purchasePrice: "2200", sellingPrice: "2800", stockQuantity: "45", minimumStock: "8" },
  { sku: "DEMO-004", name: "Farine de maïs 5 kg", category: "Alimentation", unit: "sac", purchasePrice: "8500", sellingPrice: "10500", stockQuantity: "24", minimumStock: "5" },
  { sku: "DEMO-005", name: "Savon de toilette", category: "Hygiène", unit: "pièce", purchasePrice: "900", sellingPrice: "1200", stockQuantity: "90", minimumStock: "15" },
  { sku: "DEMO-006", name: "Eau minérale 1,5 L", category: "Boissons", unit: "bouteille", purchasePrice: "700", sellingPrice: "1000", stockQuantity: "120", minimumStock: "24" },
  { sku: "DEMO-007", name: "Lait en poudre 400 g", category: "Alimentation", unit: "boîte", purchasePrice: "6500", sellingPrice: "7800", stockQuantity: "28", minimumStock: "6" },
  { sku: "DEMO-008", name: "Pâtes alimentaires 500 g", category: "Alimentation", unit: "paquet", purchasePrice: "1400", sellingPrice: "1800", stockQuantity: "75", minimumStock: "12" },
  { sku: "DEMO-009", name: "Sucre en morceaux 500 g", category: "Alimentation", unit: "paquet", purchasePrice: "1600", sellingPrice: "2100", stockQuantity: "40", minimumStock: "8" },
  { sku: "DEMO-010", name: "Jus de fruits 1 L", category: "Boissons", unit: "brique", purchasePrice: "2500", sellingPrice: "3200", stockQuantity: "32", minimumStock: "6" },
] as const;

async function main() {
  const organizationId = process.env.DEMO_ORGANIZATION_ID;
  if (!organizationId) {
    throw new Error("Définissez DEMO_ORGANIZATION_ID avec l'identifiant de l'organisation de démonstration.");
  }
  const organization = await prisma.organization.findUnique({ where: { id: organizationId }, select: { id: true } });
  if (!organization) throw new Error("Organisation de démonstration introuvable.");

  await prisma.$transaction(async (tx) => {
    for (const item of demoProducts) {
      const product = await tx.product.upsert({
        where: { organizationId_sku: { organizationId, sku: item.sku } },
        create: { ...item, organizationId, isDemo: true, demoBatch: "BOUTIKA-DEMO-V1" },
        update: { ...item, isDemo: true, demoBatch: "BOUTIKA-DEMO-V1" },
      });
      const movementExists = await tx.stockMovement.findFirst({
        where: { productId: product.id, type: "INITIAL", isDemo: true },
        select: { id: true },
      });
      if (!movementExists) {
        await tx.stockMovement.create({
          data: {
            organizationId,
            productId: product.id,
            type: "INITIAL",
            quantity: item.stockQuantity,
            unitCost: item.purchasePrice,
            note: "Stock initial — jeu de démonstration BOUTIKä",
            isDemo: true,
          },
        });
      }
    }
  });
  console.log(`Jeu de démonstration prêt : ${demoProducts.length} produits.`);
}

main().finally(async () => prisma.$disconnect());
