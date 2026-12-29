import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../server/infrastructure/prisma";
import { getAuthenticatedSession } from "../../../server/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parseDate(value: string | null, fallback: Date) {
  if (!value) return fallback;
  const parsed = new Date(value + "T00:00:00.000");
  return Number.isNaN(parsed.getTime()) ? fallback : parsed;
}

export async function GET(request: NextRequest) {
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  if (!session.permissions.includes("reports.read")) return NextResponse.json({ error: "Permission insuffisante." }, { status: 403 });

  const now = new Date();
  const defaultFrom = new Date(now.getFullYear(), now.getMonth(), 1);
  const from = parseDate(request.nextUrl.searchParams.get("from"), defaultFrom);
  const toInput = parseDate(request.nextUrl.searchParams.get("to"), now);
  const to = new Date(toInput.getFullYear(), toInput.getMonth(), toInput.getDate() + 1);
  if (from >= to || to.getTime() - from.getTime() > 366 * 24 * 60 * 60 * 1000) {
    return NextResponse.json({ error: "Période invalide : choisissez une durée maximale de 366 jours." }, { status: 400 });
  }

  try {
    const organizationId = session.company.id;
    const range = { gte: from, lt: to };
    const [sales, payments, purchases, movements, products] = await Promise.all([
      prisma.sale.findMany({
        where: { organizationId, isDemo: false, createdAt: range },
        orderBy: { createdAt: "desc" },
        include: { customer: { select: { name: true } }, items: { include: { product: { select: { id: true, name: true, sku: true } } } }, payments: { select: { amount: true } } },
      }),
      prisma.payment.findMany({ where: { organizationId, sale: { isDemo: false }, createdAt: range }, select: { saleId: true, amount: true, method: true, createdAt: true } }),
      prisma.purchase.findMany({
        where: { organizationId, isDemo: false, createdAt: range },
        include: { items: { include: { product: { select: { id: true, name: true } } } } },
      }),
      prisma.stockMovement.findMany({ where: { organizationId, isDemo: false, createdAt: range }, orderBy: { createdAt: "desc" }, take: 100, include: { product: { select: { name: true, sku: true } } } }),
      prisma.product.findMany({ where: { organizationId, isDemo: false, status: "ACTIVE" }, select: { id: true, name: true, sku: true, stockQuantity: true, purchasePrice: true, sellingPrice: true, minimumStock: true } }),
    ]);

    const paidInPeriodBySale = new Map<string, number>();
    for (const payment of payments) paidInPeriodBySale.set(payment.saleId, (paidInPeriodBySale.get(payment.saleId) || 0) + Number(payment.amount));
    const saleRows = sales.map(sale => {
      const total = sale.items.reduce((sum, item) => sum + Number(item.quantity) * Number(item.unitPrice), 0);
      const cost = sale.items.reduce((sum, item) => sum + Number(item.quantity) * Number(item.unitCost), 0);
      const paid = sale.payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
      return { id: sale.id, reference: sale.reference, customer: sale.customer?.name || "Client de passage", createdAt: sale.createdAt.toISOString(), total, cost, margin: total - cost, paid, paidInPeriod: paidInPeriodBySale.get(sale.id) || 0, due: Math.max(0, total - paid) };
    });
    const purchaseTotal = purchases.reduce((sum, purchase) => sum + purchase.items.reduce((part, item) => part + Number(item.quantity) * Number(item.unitCost), 0), 0);
    const salesTotal = saleRows.reduce((sum, sale) => sum + sale.total, 0);
    const costOfGoods = saleRows.reduce((sum, sale) => sum + sale.cost, 0);
    const paidTotal = payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
    const dueTotal = saleRows.reduce((sum, sale) => sum + sale.due, 0);
    const inventoryValue = products.reduce((sum, product) => sum + Number(product.stockQuantity) * Number(product.purchasePrice), 0);
    const topMap = new Map<string, { id: string; name: string; quantity: number; revenue: number }>();
    for (const sale of sales) for (const item of sale.items) {
      const current = topMap.get(item.product.id) || { id: item.product.id, name: item.product.name, quantity: 0, revenue: 0 };
      current.quantity += Number(item.quantity);
      current.revenue += Number(item.quantity) * Number(item.unitPrice);
      topMap.set(item.product.id, current);
    }
    const methods = new Map<string, number>();
    for (const payment of payments) methods.set(payment.method, (methods.get(payment.method) || 0) + Number(payment.amount));
    return NextResponse.json({
      period: { from: from.toISOString(), to: new Date(to.getTime() - 1).toISOString() },
      currency: session.company.currency,
      metrics: { salesCount: sales.length, salesTotal, paidTotal, dueTotal, purchasesCount: purchases.length, purchaseTotal, costOfGoods, grossMargin: salesTotal - costOfGoods, inventoryValue, lowStockCount: products.filter(p => Number(p.stockQuantity) <= Number(p.minimumStock)).length },
      sales: saleRows.slice(0, 100),
      topProducts: [...topMap.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 10),
      paymentMethods: [...methods.entries()].map(([method, amount]) => ({ method, amount })).sort((a, b) => b.amount - a.amount),
      movements: movements.map(m => ({ id: m.id, product: m.product.name, sku: m.product.sku, type: m.type, quantity: Number(m.quantity), createdAt: m.createdAt.toISOString(), note: m.note })),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Impossible de calculer les rapports pour le moment." }, { status: 503 });
  }
}
