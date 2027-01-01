import { randomUUID } from "node:crypto";
import { weightedAverageUnitCost } from "../../../server/domain/inventory-cost";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../server/infrastructure/prisma";
import { getAuthenticatedSession } from "../../../server/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSchema = z.object({
  reason: z.string().trim().min(2).max(180),
  notes: z.string().trim().max(1000).optional().default(""),
  items: z.array(z.object({
    productId: z.string().min(1),
    quantity: z.number().finite().positive().max(1_000_000),
    unitCostEstimate: z.number().finite().min(0).max(1_000_000_000).optional().default(0),
  }).strict()).min(1).max(100),
}).strict();

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("approve"), items: z.array(z.object({ productId: z.string().min(1), quantity: z.number().finite().positive().max(1_000_000) }).strict()).min(1).max(100).optional() }).strict(),
  z.object({ action: z.literal("reject"), reason: z.string().trim().min(2).max(500) }).strict(),
  z.object({ action: z.literal("receive"), items: z.array(z.object({ productId: z.string().min(1), quantity: z.number().finite().min(0).max(1_000_000) }).strict()).min(1).max(100) }).strict(),
  z.object({ action: z.literal("cancel") }).strict(),
]);

function sameOrigin(request: NextRequest) {
  return request.headers.get("origin") === new URL(request.url).origin;
}

export async function GET() {
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  if (!session.permissions.includes("requisitions.read")) return NextResponse.json({ error: "Permission insuffisante." }, { status: 403 });
  try {
    const [requisitions, products] = await Promise.all([
      prisma.requisition.findMany({
        where: { organizationId: session.company.id },
        orderBy: { createdAt: "desc" },
        take: 150,
        include: {
          requestedBy: { select: { id: true, fullName: true } },
          approvedBy: { select: { id: true, fullName: true } },
          items: { include: { product: { select: { id: true, sku: true, name: true, unit: true, stockQuantity: true } } } },
        },
      }),
      prisma.product.findMany({
        where: { organizationId: session.company.id, status: "ACTIVE", isDemo: false },
        orderBy: { name: "asc" },
        select: { id: true, sku: true, name: true, unit: true, stockQuantity: true, purchasePrice: true },
      }),
    ]);
    return NextResponse.json({
      requisitions: requisitions.map(r => ({
        id: r.id, reference: r.reference, status: r.status, reason: r.reason, notes: r.notes,
        createdAt: r.createdAt.toISOString(), approvedAt: r.approvedAt?.toISOString() ?? null,
        receivedAt: r.receivedAt?.toISOString() ?? null,
        requestedBy: r.requestedBy, approvedBy: r.approvedBy,
        items: r.items.map(i => ({
          productId: i.productId, sku: i.product.sku, name: i.product.name, unit: i.product.unit,
          stockQuantity: Number(i.product.stockQuantity), requestedQuantity: Number(i.requestedQuantity),
          approvedQuantity: Number(i.approvedQuantity), receivedQuantity: Number(i.receivedQuantity),
          unitCostEstimate: Number(i.unitCostEstimate),
        })),
      })),
      products: products.map(p => ({ ...p, stockQuantity: Number(p.stockQuantity), purchasePrice: Number(p.purchasePrice) })),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Données des réquisitions indisponibles." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  if (!session.permissions.includes("requisitions.write")) return NextResponse.json({ error: "Permission insuffisante." }, { status: 403 });
  let input: z.infer<typeof createSchema>;
  try { input = createSchema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Réquisition invalide : vérifiez le motif et les produits." }, { status: 400 }); }

  const quantities = new Map<string, number>();
  for (const item of input.items) quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
  if ([...quantities.values()].some(value => value > 1_000_000)) return NextResponse.json({ error: "Quantité cumulée invalide." }, { status: 400 });
  if (quantities.size !== input.items.length) return NextResponse.json({ error: "Chaque produit ne doit apparaître qu’une seule fois dans une réquisition." }, { status: 400 });

  try {
    const created = await prisma.$transaction(async tx => {
      const ids = [...quantities.keys()];
      const products = await tx.product.findMany({ where: { id: { in: ids }, organizationId: session.company.id, status: "ACTIVE", isDemo: false }, select: { id: true } });
      if (products.length !== ids.length) throw new Error("PRODUCT_NOT_FOUND");
      const reference = "REQ-" + new Date().toISOString().slice(0, 10).replaceAll("-", "") + "-" + randomUUID().slice(0, 8).toUpperCase();
      const requisition = await tx.requisition.create({
        data: {
          organizationId: session.company.id, reference, reason: input.reason, notes: input.notes || null,
          requestedById: session.user.id, status: "SUBMITTED",
          items: { create: input.items.map(i => ({ productId: i.productId, requestedQuantity: i.quantity, unitCostEstimate: i.unitCostEstimate })) },
        },
        select: { id: true, reference: true, status: true, createdAt: true },
      });
      await tx.auditLog.create({ data: { organizationId: session.company.id, actorUserId: session.user.id, action: "REQUISITION_SUBMITTED", resource: "Requisition", resourceId: requisition.id, metadata: { reference, itemCount: input.items.length } } });
      return requisition;
    }, { isolationLevel: "Serializable", maxWait: 10_000, timeout: 15_000 });
    return NextResponse.json({ created: true, requisition: { ...created, createdAt: created.createdAt.toISOString() } }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof Error && error.message === "PRODUCT_NOT_FOUND") return NextResponse.json({ error: "Un produit est introuvable ou appartient à un autre catalogue." }, { status: 404 });
    return NextResponse.json({ error: "Création de la réquisition impossible." }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  let input: z.infer<typeof actionSchema> & { requisitionId?: string };
  try {
    const body = await request.json();
    const requisitionId = z.string().min(1).parse(body.requisitionId);
    const { requisitionId: _id, ...actionBody } = body;
    input = { ...actionSchema.parse(actionBody), requisitionId };
  } catch { return NextResponse.json({ error: "Action de réquisition invalide." }, { status: 400 }); }

  const canApprove = session.permissions.includes("requisitions.approve");
  const canWrite = session.permissions.includes("requisitions.write");
  if ((input.action === "approve" || input.action === "reject") && !canApprove) return NextResponse.json({ error: "Permission d’approbation requise." }, { status: 403 });
  if ((input.action === "receive" || input.action === "cancel") && !canWrite) return NextResponse.json({ error: "Permission insuffisante." }, { status: 403 });

  try {
    const result = await prisma.$transaction(async tx => {
      const requisition = await tx.requisition.findFirst({
        where: { id: input.requisitionId, organizationId: session.company.id },
        include: { items: true },
      });
      if (!requisition) throw new Error("REQUISITION_NOT_FOUND");

      let resultStatus = requisition.status;
      if (input.action === "approve") {
        if (requisition.status !== "SUBMITTED") throw new Error("INVALID_TRANSITION");
        const approved = input.items ?? requisition.items.map(i => ({ productId: i.productId, quantity: Number(i.requestedQuantity) }));
        if (approved.length !== requisition.items.length || new Set(approved.map(a => a.productId)).size !== requisition.items.length || approved.some(a => !requisition.items.some(i => i.productId === a.productId))) throw new Error("ITEM_SET_MISMATCH");
        for (const item of approved) {
          await tx.requisitionItem.update({ where: { requisitionId_productId: { requisitionId: requisition.id, productId: item.productId } }, data: { approvedQuantity: item.quantity } });
        }
        await tx.requisition.update({ where: { id: requisition.id }, data: { status: "APPROVED", approvedById: session.user.id, approvedAt: new Date() } });
        resultStatus = "APPROVED";
      } else if (input.action === "reject") {
        if (requisition.status !== "SUBMITTED") throw new Error("INVALID_TRANSITION");
        await tx.requisition.update({ where: { id: requisition.id }, data: { status: "REJECTED", notes: [requisition.notes, "Refus : " + input.reason].filter(Boolean).join("\n") } });
        resultStatus = "REJECTED";
      } else if (input.action === "cancel") {
        if (!["DRAFT", "SUBMITTED"].includes(requisition.status)) throw new Error("INVALID_TRANSITION");
        if (requisition.requestedById !== session.user.id && !canApprove) throw new Error("CANCEL_FORBIDDEN");
        await tx.requisition.update({ where: { id: requisition.id }, data: { status: "CANCELLED" } });
        resultStatus = "CANCELLED";
      } else {
        if (!["APPROVED", "PARTIALLY_RECEIVED"].includes(requisition.status)) throw new Error("INVALID_TRANSITION");
        if (input.items.length !== requisition.items.length || new Set(input.items.map(a => a.productId)).size !== requisition.items.length || input.items.some(a => !requisition.items.some(i => i.productId === a.productId))) throw new Error("ITEM_SET_MISMATCH");
        for (const received of input.items) {
          const item = requisition.items.find(i => i.productId === received.productId)!;
          const remaining = Number(item.approvedQuantity) - Number(item.receivedQuantity);
          if (received.quantity > remaining) throw new Error("RECEIVED_EXCEEDS_APPROVED");
          if (received.quantity > 0) {
            const product = await tx.product.findFirst({ where: { id: item.productId, organizationId: session.company.id, status: "ACTIVE" } });
            if (!product) throw new Error("PRODUCT_NOT_FOUND");
            const weightedUnitCost = weightedAverageUnitCost(product.stockQuantity, product.purchasePrice, received.quantity, item.unitCostEstimate);
            await tx.product.update({ where: { id: product.id }, data: { stockQuantity: { increment: received.quantity }, purchasePrice: weightedUnitCost } });
            await tx.stockMovement.create({ data: { organizationId: session.company.id, productId: product.id, type: "PURCHASE", isDemo: false, quantity: received.quantity, unitCost: item.unitCostEstimate, note: "Réception " + requisition.reference } });
          }
          await tx.requisitionItem.update({ where: { id: item.id }, data: { receivedQuantity: { increment: received.quantity } } });
        }
        const fullyReceived = requisition.items.every(item => Number(item.receivedQuantity) + (input.items.find(i => i.productId === item.productId)?.quantity ?? 0) >= Number(item.approvedQuantity));
        resultStatus = fullyReceived ? "RECEIVED" : "PARTIALLY_RECEIVED";
        await tx.requisition.update({ where: { id: requisition.id }, data: { status: resultStatus, receivedAt: fullyReceived ? new Date() : null } });
      }
      await tx.auditLog.create({ data: { organizationId: session.company.id, actorUserId: session.user.id, action: "REQUISITION_" + input.action.toUpperCase(), resource: "Requisition", resourceId: requisition.id, metadata: { reference: requisition.reference } } });
      return { id: requisition.id, reference: requisition.reference, status: resultStatus };
    }, { isolationLevel: "Serializable", maxWait: 10_000, timeout: 15_000 });
    return NextResponse.json({ updated: true, requisition: result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    const responses: Record<string, [string, number]> = {
      REQUISITION_NOT_FOUND: ["Réquisition introuvable.", 404],
      INVALID_TRANSITION: ["Cette action n’est pas autorisée pour le statut actuel.", 409],
      ITEM_SET_MISMATCH: ["La liste des articles ne correspond pas à la réquisition.", 400],
      RECEIVED_EXCEEDS_APPROVED: ["La quantité reçue dépasse la quantité approuvée.", 409],
      PRODUCT_NOT_FOUND: ["Un produit n’est plus disponible.", 404],
      CANCEL_FORBIDDEN: ["Seul le demandeur ou un approbateur peut annuler cette demande.", 403],
    };
    const [message, status] = responses[code] ?? ["Mise à jour de la réquisition impossible.", 503];
    return NextResponse.json({ error: message }, { status });
  }
}
