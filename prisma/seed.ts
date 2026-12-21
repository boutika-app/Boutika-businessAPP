import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// Catalogue de démonstration spécialisé quincaillerie : références, unités,
// prix et stocks illustratifs en FC (CDF), modifiables depuis l'application.
const demoProducts = [
  { sku: "QNC-001", name: "Ciment gris 50 kg", category: "Matériaux de construction", unit: "sac", purchasePrice: "28000", sellingPrice: "32000", stockQuantity: "120", minimumStock: "20" },
  { sku: "QNC-002", name: "Fer à béton Ø 12 mm", category: "Ferraillage", unit: "barre", purchasePrice: "18500", sellingPrice: "22000", stockQuantity: "85", minimumStock: "15" },
  { sku: "QNC-003", name: "Tôle galvanisée 3 m", category: "Couverture", unit: "pièce", purchasePrice: "26000", sellingPrice: "31000", stockQuantity: "48", minimumStock: "10" },
  { sku: "QNC-004", name: "Clous de construction", category: "Quincaillerie", unit: "kg", purchasePrice: "4500", sellingPrice: "6000", stockQuantity: "32", minimumStock: "8" },
  { sku: "QNC-005", name: "Peinture blanche 20 L", category: "Peinture", unit: "seau", purchasePrice: "52000", sellingPrice: "65000", stockQuantity: "18", minimumStock: "4" },
  { sku: "QNC-006", name: "Tuyau PVC Ø 100 mm", category: "Plomberie", unit: "barre", purchasePrice: "12500", sellingPrice: "16000", stockQuantity: "40", minimumStock: "8" },
  { sku: "QNC-007", name: "Robinet chromé 1/2 pouce", category: "Plomberie", unit: "pièce", purchasePrice: "8500", sellingPrice: "11500", stockQuantity: "26", minimumStock: "5" },
  { sku: "QNC-008", name: "Câble électrique 2,5 mm²", category: "Électricité", unit: "rouleau", purchasePrice: "68000", sellingPrice: "82000", stockQuantity: "12", minimumStock: "3" },
  { sku: "QNC-009", name: "Disque à tronçonner 115 mm", category: "Outillage", unit: "pièce", purchasePrice: "1800", sellingPrice: "2500", stockQuantity: "75", minimumStock: "15" },
  { sku: "QNC-010", name: "Serrure à cylindre", category: "Serrurerie", unit: "pièce", purchasePrice: "14500", sellingPrice: "19000", stockQuantity: "20", minimumStock: "5" },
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
        create: { ...item, organizationId, isDemo: true, demoBatch: "BOUTIKA-QUINCAILLERIE-DEMO-V1" },
        update: { ...item, isDemo: true, demoBatch: "BOUTIKA-QUINCAILLERIE-DEMO-V1" },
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
            note: "Stock initial — démonstration quincaillerie BOUTIKä",
            isDemo: true,
          },
        });
      }
    }
  });
  console.log(`Catalogue de démonstration quincaillerie prêt : ${demoProducts.length} produits.`);
}

main().finally(async () => prisma.$disconnect());
