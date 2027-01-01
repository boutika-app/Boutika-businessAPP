import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../server/infrastructure/prisma";
import { getAuthenticatedSession } from "../../../server/auth/session";
import { hasThreeDecimalPlaces, hasTwoDecimalPlaces } from "../../../server/domain/money";
import { paymentAccountCode, postJournalEntry } from "../../../server/accounting/ledger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  idempotencyKey: z.string().uuid(),
  customerId: z.string().min(1).nullable().optional(),
  payment: z.object({ amount: z.number().finite().positive().max(1_000_000_000).refine(hasTwoDecimalPlaces), method: z.enum(["CASH", "MOBILE_MONEY", "CARD", "BANK_TRANSFER", "OTHER"]), reference: z.string().trim().max(120).optional().default("") }).strict().optional(),
  items: z.array(z.object({
    productId: z.string().min(1),
    quantity: z.number().finite().positive().max(1_000_000).refine(hasThreeDecimalPlaces),
  }).strict()).min(1).max(200),
}).strict();

export async function GET(request: NextRequest) {
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  if (!session.permissions.includes("sales.read")) return NextResponse.json({ error: "Permission insuffisante." }, { status: 403 });
  const url = new URL(request.url);
  const query = (url.searchParams.get("q") ?? "").trim().slice(0, 80);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const createdAt: { gte?: Date; lte?: Date } = {};
  if (from && !Number.isNaN(Date.parse(from))) createdAt.gte = new Date(from);
  if (to && !Number.isNaN(Date.parse(to))) createdAt.lte = new Date(to);
  const where = {
    organizationId: session.company.id,
    ...(Object.keys(createdAt).length ? { createdAt } : {}),
    ...(query ? { OR: [{ reference: { contains: query, mode: "insensitive" as const } }, { items: { some: { product: { name: { contains: query, mode: "insensitive" as const } } } } }] } : {}),
  };
  try {
    const sales = await prisma.sale.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { customer: { select: { id: true, name: true, phone: true } }, payments: true, items: { include: { product: { select: { id: true, name: true, sku: true, unit: true } } } } },
    });
    return NextResponse.json({
      sales: sales.map(sale => ({
        id: sale.id,
        reference: sale.reference,
        createdAt: sale.createdAt.toISOString(),
        customer: sale.customer ? { id: sale.customer.id, name: sale.customer.name, phone: sale.customer.phone } : null,
        paid: sale.payments.reduce((sum, payment) => sum + Number(payment.amount), 0),
        due: Math.max(0, sale.items.reduce((sum, item) => sum + Number(item.quantity) * Number(item.unitPrice), 0) - sale.payments.reduce((sum, payment) => sum + Number(payment.amount), 0)),
        total: sale.items.reduce((sum, item) => sum + Number(item.quantity) * Number(item.unitPrice), 0),
        items: sale.items.map(item => ({
          productId: item.productId,
          name: item.product.name,
          sku: item.product.sku,
          unit: item.product.unit,
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice),
          lineTotal: Number(item.quantity) * Number(item.unitPrice),
        })),
      })),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Historique des ventes indisponible." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  }
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  if (!session.permissions.includes("sales.write")) return NextResponse.json({ error: "Permission insuffisante." }, { status: 403 });

  let input: z.infer<typeof schema>;
  try { input = schema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Panier de vente invalide." }, { status: 400 }); }

  // Combine duplicate product lines before validating and decrementing stock.
  const quantities = new Map<string, number>();
  for (const item of input.items) quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
  if ([...quantities.values()].some(quantity => !Number.isFinite(quantity) || quantity > 1_000_000)) {
    return NextResponse.json({ error: "Quantité totale invalide." }, { status: 400 });
  }

  try {
    const result = await prisma.$transaction(async tx => {
      const previous = await tx.sale.findFirst({
        where: { organizationId: session.company.id, idempotencyKey: input.idempotencyKey },
        include: { customer: { select: { id: true, name: true, phone: true } }, payments: true, items: { include: { product: { select: { id: true, name: true, sku: true, unit: true } } } } },
      });
      if (previous) {
        const previousLines = previous.items.map(item => ({ productId: item.productId, quantity: Number(item.quantity) })).sort((a,b) => a.productId.localeCompare(b.productId));
        const requestedLines = [...quantities.entries()].map(([productId, quantity]) => ({ productId, quantity })).sort((a,b) => a.productId.localeCompare(b.productId));
        const previousInitialPayment = previous.payments.find(payment => payment.idempotencyKey === input.idempotencyKey);
        const samePayment = input.payment ? !!previousInitialPayment && Number(previousInitialPayment.amount) === input.payment.amount && previousInitialPayment.method === input.payment.method : !previousInitialPayment;
        if (previous.customerId !== (input.customerId || null) || JSON.stringify(previousLines) !== JSON.stringify(requestedLines) || !samePayment) throw new Error("IDEMPOTENCY_KEY_REUSED");
        return { sale: previous, replayed: true, paid: previous.payments.reduce((sum, payment) => sum + Number(payment.amount), 0) };
      }

      const ids = [...quantities.keys()];
      const products = await tx.product.findMany({
        where: { organizationId: session.company.id, id: { in: ids }, status: "ACTIVE" },
      });
      if (products.length !== ids.length) throw new Error("PRODUCT_NOT_FOUND");
      const demoMode = products.every(product => product.isDemo);
      if (!demoMode && products.some(product => product.isDemo)) throw new Error("MIXED_DEMO_SALE");

      if (input.customerId) {
        const customer = await tx.customer.findFirst({ where: { id: input.customerId, organizationId: session.company.id, isActive: true }, select: { id: true } });
        if (!customer) throw new Error("CUSTOMER_NOT_FOUND");
      }
      const lines = products.map(product => {
        const quantity = quantities.get(product.id)!;
        return { product, quantity, unitPrice: product.sellingPrice };
      });
      const totalAmount = lines.reduce((sum, line) => sum + line.quantity * Number(line.unitPrice), 0);
      if (input.payment && input.payment.amount > totalAmount) throw new Error("PAYMENT_EXCEEDS_TOTAL");
      const reference = `VTE-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${randomUUID().slice(0, 8).toUpperCase()}`;
      const sale = await tx.sale.create({
        data: {
          organizationId: session.company.id,
          reference,
          isDemo: demoMode,
          idempotencyKey: input.idempotencyKey,
          customerId: input.customerId || null,
          items: { create: lines.map(line => ({
            productId: line.product.id,
            quantity: line.quantity,
            unitPrice: line.unitPrice,
            unitCost: line.product.purchasePrice,
          })) },
        },
        include: { customer: { select: { id: true, name: true, phone: true } }, payments: true, items: { include: { product: { select: { id: true, name: true, sku: true, unit: true } } } } },
      });

      for (const line of lines) {
        const updated = await tx.product.updateMany({
          where: {
            id: line.product.id,
            organizationId: session.company.id,
            status: "ACTIVE",
            stockQuantity: { gte: line.quantity },
          },
          data: { stockQuantity: { decrement: line.quantity } },
        });
        if (updated.count !== 1) throw new Error("INSUFFICIENT_STOCK");
        await tx.stockMovement.create({
          data: {
            organizationId: session.company.id,
            productId: line.product.id,
            type: "SALE",
            isDemo: demoMode,
            quantity: -line.quantity,
            unitCost: line.product.purchasePrice,
            note: `Vente ${reference}`,
          },
        });
      }

      if (input.payment) {
        const cashSession = input.payment.method === "CASH"
          ? await tx.cashSession.findFirst({ where: { organizationId: session.company.id, closedAt: null }, select: { id: true } })
          : null;
        if (input.payment.method === "CASH" && !cashSession) throw new Error("CASH_SESSION_NOT_OPEN");
        const payment = await tx.payment.create({ data: { organizationId: session.company.id, saleId: sale.id, customerId: input.customerId || null, amount: input.payment.amount, idempotencyKey: input.idempotencyKey, method: input.payment.method, reference: input.payment.reference || null, receivedBy: session.user.id } });
        if (cashSession) {
          await tx.cashTransaction.create({ data: { organizationId: session.company.id, sessionId: cashSession.id, actorUserId: session.user.id, type: "SALE_RECEIPT", amount: input.payment.amount, method: "CASH", reference: reference, description: `Encaissement vente ${reference}`, paymentId: payment.id } });
        }
      }

      if (!demoMode && totalAmount > 0) {
        const costOfGoods = sale.items.reduce((sum, item) => sum + Number(item.quantity) * Number(item.unitCost), 0);
        const journalLines = [
          { accountCode: "411", debit: totalAmount, credit: 0, label: "Créance client · " + reference },
          { accountCode: "701", debit: 0, credit: totalAmount, label: "Vente de marchandises · " + reference },
        ];
        if (costOfGoods > 0) journalLines.push(
          { accountCode: "603", debit: costOfGoods, credit: 0, label: "Coût des marchandises vendues · " + reference },
          { accountCode: "31", debit: 0, credit: costOfGoods, label: "Sortie de stock · " + reference },
        );
        await postJournalEntry(tx, {
          organizationId: session.company.id, sourceType: "SALE", sourceId: sale.id,
          reference: "JRN-" + reference, description: "Facturation de la vente " + reference,
          entryDate: sale.createdAt, lines: journalLines,
        });
      }
      if (!demoMode && input.payment && totalAmount > 0) {
        const initialPayment = await tx.payment.findFirst({ where: { organizationId: session.company.id, idempotencyKey: input.idempotencyKey } });
        if (initialPayment) await postJournalEntry(tx, {
          organizationId: session.company.id, sourceType: "PAYMENT", sourceId: initialPayment.id,
          reference: "JRN-PAY-" + reference, description: "Encaissement initial de la vente " + reference,
          entryDate: initialPayment.createdAt,
          lines: [
            { accountCode: paymentAccountCode(input.payment.method), debit: input.payment.amount, credit: 0, label: "Moyen de paiement reçu" },
            { accountCode: "411", debit: 0, credit: input.payment.amount, label: "Règlement client " + reference },
          ],
        });
      }

      await tx.auditLog.create({
        data: {
          organizationId: session.company.id,
          actorUserId: session.user.id,
          action: "SALE_CREATED",
          resource: "Sale",
          resourceId: sale.id,
          metadata: { reference, lineCount: lines.length, idempotencyKey: input.idempotencyKey },
        },
      });
      return { sale, replayed: false, paid: input.payment?.amount ?? 0 };
    }, { isolationLevel: "Serializable", maxWait: 10_000, timeout: 15_000 });

    const total = result.sale.items.reduce((sum, item) => sum + Number(item.quantity) * Number(item.unitPrice), 0);
    return NextResponse.json({
      created: true,
      replayed: result.replayed,
      sale: {
        id: result.sale.id,
        reference: result.sale.reference,
        createdAt: result.sale.createdAt.toISOString(),
        customer: result.sale.customer ? { id: result.sale.customer.id, name: result.sale.customer.name, phone: result.sale.customer.phone } : null,
        paid: result.paid,
        due: Math.max(0, total - result.paid),
        total,
        items: result.sale.items.map(item => ({
          productId: item.productId,
          name: item.product.name,
          sku: item.product.sku,
          unit: item.product.unit,
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice),
          lineTotal: Number(item.quantity) * Number(item.unitPrice),
        })),
      },
    }, { status: result.replayed ? 200 : 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof Error && error.message === "MIXED_DEMO_SALE") return NextResponse.json({ error: "Ne mélangez pas les produits de démonstration et les produits réels dans une même vente." }, { status: 400 });
    if (error instanceof Error && error.message === "IDEMPOTENCY_KEY_REUSED") return NextResponse.json({ error: "Cette clé de vente a déjà été utilisée pour un autre panier ou paiement." }, { status: 409 });
    if (error instanceof Error && error.message === "CUSTOMER_NOT_FOUND") return NextResponse.json({ error: "Client introuvable ou inactif." }, { status: 404 });
    if (error instanceof Error && error.message === "PAYMENT_EXCEEDS_TOTAL") return NextResponse.json({ error: "Le montant encaissé dépasse le total de la vente." }, { status: 400 });
    if (error instanceof Error && error.message === "CASH_SESSION_NOT_OPEN") return NextResponse.json({ error: "Ouvrez la caisse avant d’enregistrer un paiement en espèces." }, { status: 409 });
    if (error instanceof Error && error.message === "PRODUCT_NOT_FOUND") return NextResponse.json({ error: "Un ou plusieurs produits sont introuvables ou indisponibles." }, { status: 404 });
    if (error instanceof Error && error.message === "INSUFFICIENT_STOCK") return NextResponse.json({ error: "Stock insuffisant : la vente n’a pas été enregistrée." }, { status: 409 });
    return NextResponse.json({ error: "Enregistrement de la vente impossible." }, { status: 503 });
  }
}
