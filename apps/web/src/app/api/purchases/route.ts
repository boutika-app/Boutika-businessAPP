import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../server/infrastructure/prisma";
import { getAuthenticatedSession } from "../../../server/auth/session";
import { postJournalEntry } from "../../../server/accounting/ledger";
import { weightedAverageUnitCost } from "../../../server/domain/inventory-cost";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const schema = z.object({
  idempotencyKey: z.string().uuid(),
  supplierId: z.string().min(1).nullable().optional(),
  supplierName: z.string().trim().max(160).optional().default(""),
  items: z.array(z.object({ productId: z.string().min(1), quantity: z.number().finite().positive().max(1_000_000), unitCost: z.number().finite().min(0).max(1_000_000_000) }).strict()).min(1).max(200),
}).strict();
function originAllowed(request: NextRequest) { return request.headers.get("origin") === new URL(request.url).origin; }

export async function GET(request: NextRequest) {
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  if (!session.permissions.includes("purchases.read")) return NextResponse.json({ error: "Permission insuffisante." }, { status: 403 });
  const url = new URL(request.url);
  const from = url.searchParams.get("from"), to = url.searchParams.get("to");
  const createdAt: { gte?: Date; lte?: Date } = {};
  if (from && !Number.isNaN(Date.parse(from))) createdAt.gte = new Date(from);
  if (to && !Number.isNaN(Date.parse(to))) createdAt.lte = new Date(to);
  try {
    const purchases = await prisma.purchase.findMany({
      where: { organizationId: session.company.id, ...(Object.keys(createdAt).length ? { createdAt } : {}) },
      orderBy: { createdAt: "desc" }, take: 100,
      include: { supplier: { select: { id: true, name: true } }, items: { include: { product: { select: { id: true, name: true, sku: true, unit: true } } } } },
    });
    return NextResponse.json({ purchases: purchases.map(p => ({ id: p.id, reference: p.reference, createdAt: p.createdAt.toISOString(), supplier: p.supplier, supplierName: p.supplierName, total: p.items.reduce((sum, i) => sum + Number(i.quantity) * Number(i.unitCost), 0), items: p.items.map(i => ({ productId: i.productId, name: i.product.name, sku: i.product.sku, unit: i.product.unit, quantity: Number(i.quantity), unitCost: Number(i.unitCost) })) })) }, { headers: { "Cache-Control": "no-store" } });
  } catch { return NextResponse.json({ error: "Historique des achats indisponible." }, { status: 503 }); }
}

export async function POST(request: NextRequest) {
  if (!originAllowed(request)) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  if (!session.permissions.includes("purchases.write")) return NextResponse.json({ error: "Permission insuffisante." }, { status: 403 });
  let input: z.infer<typeof schema>;
  try { input = schema.parse(await request.json()); } catch { return NextResponse.json({ error: "Bon d’achat invalide." }, { status: 400 }); }
  const quantities = new Map<string, number>();
  for (const item of input.items) quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
  if ([...quantities.values()].some(q => !Number.isFinite(q) || q > 1_000_000)) return NextResponse.json({ error: "Quantité totale invalide." }, { status: 400 });
  try {
    const result = await prisma.$transaction(async tx => {
      const previous = await tx.purchase.findFirst({ where: { organizationId: session.company.id, idempotencyKey: input.idempotencyKey }, include: { items: true } });
      if (previous) {
        const oldItems = previous.items.map(i => ({ productId: i.productId, quantity: Number(i.quantity), unitCost: Number(i.unitCost) })).sort((a,b) => a.productId.localeCompare(b.productId));
        const newItems = input.items.map(i => ({ productId: i.productId, quantity: i.quantity, unitCost: i.unitCost })).sort((a,b) => a.productId.localeCompare(b.productId));
        if (previous.supplierId !== (input.supplierId || null) || (previous.supplierName || "") !== (input.supplierName || "") && !input.supplierId || JSON.stringify(oldItems) !== JSON.stringify(newItems)) throw new Error("IDEMPOTENCY_KEY_REUSED");
        return { purchase: previous, replayed: true };
      }
      let supplierName = input.supplierName;
      if (input.supplierId) {
        const supplier = await tx.supplier.findFirst({ where: { id: input.supplierId, organizationId: session.company.id, isActive: true } });
        if (!supplier) throw new Error("SUPPLIER_NOT_FOUND");
        supplierName = supplier.name;
      }
      const ids = [...quantities.keys()];
      const products = await tx.product.findMany({ where: { organizationId: session.company.id, id: { in: ids }, status: "ACTIVE" } });
      if (products.length !== ids.length) throw new Error("PRODUCT_NOT_FOUND");
      const demoMode = products.every(product => product.isDemo);
      if (!demoMode && products.some(product => product.isDemo)) throw new Error("MIXED_DEMO_PURCHASE");
      const items = input.items.map(item => ({ ...item }));
      const reference = "ACH-" + new Date().toISOString().slice(0,10).replaceAll("-","") + "-" + randomUUID().slice(0,8).toUpperCase();
      const purchase = await tx.purchase.create({
        data: { organizationId: session.company.id, reference, isDemo: demoMode, idempotencyKey: input.idempotencyKey, supplierId: input.supplierId || null, supplierName: supplierName || null, items: { create: items.map(i => ({ productId: i.productId, quantity: i.quantity, unitCost: i.unitCost })) } },
        select: { id: true, reference: true, createdAt: true },
      });
      const receiptByProduct = new Map<string, { quantity: number; totalCost: number }>();
      for (const item of items) {
        const current = receiptByProduct.get(item.productId) ?? { quantity: 0, totalCost: 0 };
        current.quantity += item.quantity;
        current.totalCost += item.quantity * item.unitCost;
        receiptByProduct.set(item.productId, current);
      }
      for (const [productId, receipt] of receiptByProduct) {
        const product = products.find(p => p.id === productId)!;
        const weightedUnitCost = weightedAverageUnitCost(
          product.stockQuantity,
          product.purchasePrice,
          receipt.quantity,
          receipt.totalCost / receipt.quantity,
        );
        await tx.product.update({
          where: { id: product.id },
          data: { stockQuantity: { increment: receipt.quantity }, purchasePrice: weightedUnitCost },
        });
        await tx.stockMovement.create({
          data: {
            organizationId: session.company.id, productId: product.id, type: "PURCHASE",
            isDemo: demoMode, quantity: receipt.quantity, unitCost: receipt.totalCost / receipt.quantity,
            note: "Achat " + reference,
          },
        });
      }
      const purchaseTotal = items.reduce((sum, item) => sum + item.quantity * item.unitCost, 0);
      if (!demoMode && purchaseTotal > 0) await postJournalEntry(tx, {
        organizationId: session.company.id, sourceType: "PURCHASE", sourceId: purchase.id,
        reference: "JRN-" + reference, description: "Réception de marchandises " + reference,
        entryDate: purchase.createdAt,
        lines: [
          { accountCode: "31", debit: purchaseTotal, credit: 0, label: "Entrée de stock · " + reference },
          { accountCode: "401", debit: 0, credit: purchaseTotal, label: "Dette fournisseur · " + reference },
        ],
      });
      await tx.auditLog.create({ data: { organizationId: session.company.id, actorUserId: session.user.id, action: "PURCHASE_CREATED", resource: "Purchase", resourceId: purchase.id, metadata: { reference, supplierId: input.supplierId || null, lineCount: items.length } } });
      return { purchase, replayed: false };
    }, { isolationLevel: "Serializable", maxWait: 10_000, timeout: 15_000 });
    return NextResponse.json({ created: true, replayed: result.replayed, purchase: { id: result.purchase.id, reference: result.purchase.reference, createdAt: result.purchase.createdAt.toISOString() } }, { status: result.replayed ? 200 : 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof Error && error.message === "MIXED_DEMO_PURCHASE") return NextResponse.json({ error: "Ne mélangez pas les produits de démonstration et les produits réels dans un même achat." }, { status: 400 });
    if (error instanceof Error && error.message === "IDEMPOTENCY_KEY_REUSED") return NextResponse.json({ error: "Cette clé d’achat a déjà été utilisée pour une autre réception." }, { status: 409 });
    if (error instanceof Error && error.message === "SUPPLIER_NOT_FOUND") return NextResponse.json({ error: "Fournisseur introuvable ou inactif." }, { status: 404 });
    if (error instanceof Error && error.message === "PRODUCT_NOT_FOUND") return NextResponse.json({ error: "Un ou plusieurs produits sont introuvables ou indisponibles." }, { status: 404 });
    return NextResponse.json({ error: "Enregistrement de l’achat impossible." }, { status: 503 });
  }
}
