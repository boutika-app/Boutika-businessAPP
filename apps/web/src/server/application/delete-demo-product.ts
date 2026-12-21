import type { Prisma, PrismaClient } from "@prisma/client";

type TransactionClient = Prisma.TransactionClient;

/**
 * À appeler exclusivement après authentification et contrôle serveur du rôle
 * administrateur. Ne supprime jamais un produit réel.
 */
export async function deleteDemoProduct(
  tx: TransactionClient | PrismaClient,
  input: { organizationId: string; productId: string },
): Promise<void> {
  const product = await tx.product.findFirst({
    where: {
      id: input.productId,
      organizationId: input.organizationId,
      isDemo: true,
    },
    select: { id: true },
  });

  if (!product) {
    throw new Error("Produit de démonstration introuvable ou suppression non autorisée.");
  }

  await tx.product.delete({ where: { id: product.id } });

  // Les lignes liées au produit et ses mouvements sont supprimés par FK cascade.
  // Les en-têtes ne sont retirés que s'ils sont de démonstration et désormais vides.
  await tx.sale.deleteMany({
    where: { organizationId: input.organizationId, isDemo: true, items: { none: {} } },
  });
  await tx.purchase.deleteMany({
    where: { organizationId: input.organizationId, isDemo: true, items: { none: {} } },
  });
  await tx.invoice.deleteMany({
    where: { organizationId: input.organizationId, isDemo: true, items: { none: {} } },
  });
}
