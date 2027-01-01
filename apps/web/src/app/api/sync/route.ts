import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../server/infrastructure/prisma";
import { getAuthenticatedSession } from "../../../server/auth/session";
import { hasThreeDecimalPlaces } from "../../../server/domain/money";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const operationSchema = z.object({
  operationId: z.string().uuid(),
  aggregateType: z.literal("STOCK"),
  aggregateId: z.string().min(1),
  operationType: z.literal("ADJUSTMENT"),
  payload: z.object({ quantity: z.number().finite().refine(v => v !== 0 && Math.abs(v) <= 1_000_000).refine(hasThreeDecimalPlaces), note: z.string().trim().max(500).optional().default("") }).strict(),
  createdAt: z.string().datetime(),
  baseUpdatedAt: z.string().datetime().optional(),
}).strict();
const bodySchema = z.object({ deviceKey: z.string().uuid(), operations: z.array(operationSchema).min(1).max(50) }).strict();

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  if (!session.permissions.includes("stock.write")) return NextResponse.json({ error: "Permission insuffisante." }, { status: 403 });
  let input: z.infer<typeof bodySchema>;
  try { input = bodySchema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Lot de synchronisation invalide." }, { status: 400 }); }

  try {
    const device = await prisma.device.findFirst({ where: { deviceKey: input.deviceKey, organizationId: session.company.id, revokedAt: null, OR: [{ userId: null }, { userId: session.user.id }] } });
    if (!device) return NextResponse.json({ error: "Appareil non autorisé pour cette entreprise ou cet utilisateur." }, { status: 403 });

    const results = await prisma.$transaction(async tx => {
      const outcomes: { operationId: string; status: string; reason?: string }[] = [];
      for (const operation of input.operations) {
        const previous = await tx.syncOperation.findUnique({ where: { operationId: operation.operationId } });
        if (previous) {
          if (previous.organizationId !== session.company.id || previous.deviceId !== device.id) {
            outcomes.push({ operationId: operation.operationId, status: "REJECTED", reason: "Identifiant déjà utilisé par un autre appareil." });
          } else {
            const requestedBaseVersion = operation.baseUpdatedAt ? new Date(operation.baseUpdatedAt).getTime() : null;
            const samePayload =
              previous.aggregateType === operation.aggregateType &&
              previous.aggregateId === operation.aggregateId &&
              previous.operationType === operation.operationType &&
              JSON.stringify(previous.payload) === JSON.stringify(operation.payload) &&
              (previous.baseUpdatedAt?.getTime() ?? null) === requestedBaseVersion;
            outcomes.push(samePayload
              ? { operationId: operation.operationId, status: previous.status }
              : { operationId: operation.operationId, status: "REJECTED", reason: "Cette clé d’opération a déjà été utilisée avec un contenu différent." });
          }
          continue;
        }

        const product = await tx.product.findFirst({ where: { id: operation.aggregateId, organizationId: session.company.id, status: "ACTIVE", isDemo: false } });
        if (!product) {
          await tx.syncOperation.create({ data: { operationId: operation.operationId, organizationId: session.company.id, deviceId: device.id, aggregateType: operation.aggregateType, aggregateId: operation.aggregateId, operationType: operation.operationType, payload: operation.payload, baseUpdatedAt: operation.baseUpdatedAt ? new Date(operation.baseUpdatedAt) : null, status: "REJECTED", createdAt: new Date(operation.createdAt) } });
          outcomes.push({ operationId: operation.operationId, status: "REJECTED", reason: "Produit introuvable ou inactif." });
          continue;
        }
        const baseVersion = operation.baseUpdatedAt ? new Date(operation.baseUpdatedAt) : new Date(operation.createdAt);
        const invalidBaseVersion = Number.isNaN(baseVersion.getTime()) || baseVersion.getTime() > Date.now();
        const staleProduct = operation.baseUpdatedAt
          ? product.updatedAt.getTime() !== baseVersion.getTime()
          : product.updatedAt > baseVersion;
        if (invalidBaseVersion || staleProduct) {
          await tx.syncOperation.create({ data: { operationId: operation.operationId, organizationId: session.company.id, deviceId: device.id, aggregateType: operation.aggregateType, aggregateId: operation.aggregateId, operationType: operation.operationType, payload: operation.payload, baseUpdatedAt: operation.baseUpdatedAt ? baseVersion : null, status: "CONFLICT", createdAt: new Date(operation.createdAt) } });
          outcomes.push({ operationId: operation.operationId, status: "CONFLICT", reason: invalidBaseVersion ? "Version de départ invalide." : "Le produit a été modifié sur un autre appareil depuis la dernière version synchronisée." });
          continue;
        }
        const quantity = operation.payload.quantity;
        const updated = quantity < 0
          ? await tx.product.updateMany({ where: { id: product.id, organizationId: session.company.id, stockQuantity: { gte: Math.abs(quantity) }, updatedAt: product.updatedAt }, data: { stockQuantity: { decrement: Math.abs(quantity) } } })
          : await tx.product.updateMany({ where: { id: product.id, organizationId: session.company.id, updatedAt: product.updatedAt }, data: { stockQuantity: { increment: quantity } } });
        if (updated.count !== 1) {
          await tx.syncOperation.create({ data: { operationId: operation.operationId, organizationId: session.company.id, deviceId: device.id, aggregateType: operation.aggregateType, aggregateId: operation.aggregateId, operationType: operation.operationType, payload: operation.payload, baseUpdatedAt: operation.baseUpdatedAt ? new Date(operation.baseUpdatedAt) : null, status: "CONFLICT", createdAt: new Date(operation.createdAt) } });
          outcomes.push({ operationId: operation.operationId, status: "CONFLICT", reason: "Stock modifié ou insuffisant. Une vérification manuelle est nécessaire." });
          continue;
        }
        await tx.stockMovement.create({ data: { organizationId: session.company.id, productId: product.id, type: "ADJUSTMENT", isDemo: false, quantity, unitCost: product.purchasePrice, note: operation.payload.note || "Ajustement synchronisé hors ligne" } });
        await tx.syncOperation.create({ data: { operationId: operation.operationId, organizationId: session.company.id, deviceId: device.id, aggregateType: operation.aggregateType, aggregateId: operation.aggregateId, operationType: operation.operationType, payload: operation.payload, baseUpdatedAt: operation.baseUpdatedAt ? new Date(operation.baseUpdatedAt) : null, status: "APPLIED", createdAt: new Date(operation.createdAt), appliedAt: new Date() } });
        await tx.auditLog.create({ data: { organizationId: session.company.id, actorUserId: session.user.id, action: "OFFLINE_STOCK_ADJUSTMENT_SYNCED", resource: "Product", resourceId: product.id, metadata: { operationId: operation.operationId, quantity } } });
        outcomes.push({ operationId: operation.operationId, status: "APPLIED" });
      }
      await tx.device.update({ where: { id: device.id }, data: { lastSeenAt: new Date(), lastSyncAt: new Date() } });
      return outcomes;
    }, { isolationLevel: "Serializable", maxWait: 10_000, timeout: 20_000 });

    return NextResponse.json({ synced: results.filter(r => r.status === "APPLIED").length, conflicts: results.filter(r => r.status === "CONFLICT").length, rejected: results.filter(r => r.status === "REJECTED").length, results }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Synchronisation indisponible. Les opérations locales sont conservées." }, { status: 503 });
  }
}
