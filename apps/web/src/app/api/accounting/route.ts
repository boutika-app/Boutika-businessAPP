import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../server/infrastructure/prisma";
import { getAuthenticatedSession } from "../../../server/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function dateParam(value: string | null, fallback: Date, end = false) {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  if (end && /^\d{4}-\d{2}-\d{2}$/.test(value)) date.setHours(23, 59, 59, 999);
  return date;
}

export async function GET(request: NextRequest) {
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  if (!session.permissions.includes("reports.read")) return NextResponse.json({ error: "Permission insuffisante." }, { status: 403 });

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const from = dateParam(request.nextUrl.searchParams.get("from"), monthStart);
  const to = dateParam(request.nextUrl.searchParams.get("to"), now, true);
  if (from > to || to.getTime() - from.getTime() > 366 * 24 * 60 * 60 * 1000) {
    return NextResponse.json({ error: "Période invalide (maximum 366 jours)." }, { status: 400 });
  }
  const organizationId = session.company.id;
  const period = { gte: from, lte: to };
  try {
    const [sales, payments, purchases, cashTransactions, inventory, supplierPurchases, supplierPayments, cashTotals, receivableSales] = await Promise.all([
      prisma.sale.findMany({
        where: { organizationId, isDemo: false, createdAt: period },
        include: { items: true, payments: { select: { amount: true } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.payment.findMany({
        where: { organizationId, createdAt: period, sale: { isDemo: false } },
        select: { amount: true, method: true, createdAt: true },
      }),
      prisma.purchase.findMany({
        where: { organizationId, isDemo: false, createdAt: period },
        include: { items: { select: { quantity: true, unitCost: true } } },
      }),
      prisma.cashTransaction.findMany({
        where: { organizationId, createdAt: period, method: "CASH" },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.product.findMany({
        where: { organizationId, isDemo: false, status: "ACTIVE" },
        select: { stockQuantity: true, purchasePrice: true },
      }),
      prisma.purchase.findMany({
        where: { organizationId, isDemo: false },
        include: { items: { select: { quantity: true, unitCost: true } }, payments: { select: { amount: true } } },
      }),
      prisma.purchasePayment.findMany({
        where: { organizationId, createdAt: period, purchase: { isDemo: false } },
        select: { amount: true, method: true },
      }),
      prisma.cashTransaction.groupBy({
        by: ["type"],
        where: { organizationId, createdAt: period, method: "CASH" },
        _sum: { amount: true },
      }),
      prisma.sale.findMany({
        where: { organizationId, isDemo: false, createdAt: { lte: to } },
        include: {
          items: { select: { quantity: true, unitPrice: true } },
          payments: { where: { createdAt: { lte: to } }, select: { amount: true } },
        },
      }),
    ]);
    const saleRows = sales.map(sale => {
      const total = sale.items.reduce((sum, item) => sum + Number(item.quantity) * Number(item.unitPrice), 0);
      const cost = sale.items.reduce((sum, item) => sum + Number(item.quantity) * Number(item.unitCost), 0);
      const paid = sale.payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
      return { id: sale.id, reference: sale.reference, createdAt: sale.createdAt.toISOString(), total, cost, margin: total - cost, paid, due: Math.max(0, total - paid) };
    });
    const cashIn = cashTotals.filter(item => !["EXPENSE", "CASH_OUT"].includes(item.type)).reduce((sum, item) => sum + Number(item._sum.amount ?? 0), 0);
    const cashOut = cashTotals.filter(item => ["EXPENSE", "CASH_OUT"].includes(item.type)).reduce((sum, item) => sum + Number(item._sum.amount ?? 0), 0);
    const purchaseTotal = purchases.reduce((sum, purchase) => sum + purchase.items.reduce((sub, item) => sub + Number(item.quantity) * Number(item.unitCost), 0), 0);
    const paymentTotal = payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
    const supplierPayables = supplierPurchases.reduce((sum, purchase) => {
      const total = purchase.items.reduce((sub, item) => sub + Number(item.quantity) * Number(item.unitCost), 0);
      const paid = purchase.payments.reduce((sub, payment) => sub + Number(payment.amount), 0);
      return sum + Math.max(0, total - paid);
    }, 0);
    const supplierPaymentsTotal = supplierPayments.reduce((sum, payment) => sum + Number(payment.amount), 0);
    return NextResponse.json({
      period: { from: from.toISOString(), to: to.toISOString() },
      metrics: {
        turnover: saleRows.reduce((sum, sale) => sum + sale.total, 0),
        estimatedCostOfSales: saleRows.reduce((sum, sale) => sum + sale.cost, 0),
        estimatedGrossMargin: saleRows.reduce((sum, sale) => sum + sale.margin, 0),
        collected: paymentTotal,
        receivables: receivableSales.reduce((sum, sale) => {\n          const total = sale.items.reduce((sub, item) => sub + Number(item.quantity) * Number(item.unitPrice), 0);\n          const paid = sale.payments.reduce((sub, payment) => sub + Number(payment.amount), 0);\n          return sum + Math.max(0, total - paid);\n        }, 0),
        purchases: purchaseTotal,
        supplierPayments: supplierPaymentsTotal,
        supplierPayables,
        cashIn,
        cashOut,
        cashNetMovement: cashIn - cashOut,
        inventoryValue: inventory.reduce((sum, product) => sum + Number(product.stockQuantity) * Number(product.purchasePrice), 0),
      },
      paymentMethods: Object.entries([...payments, ...supplierPayments].reduce<Record<string, number>>((acc, payment) => {
        acc[payment.method] = (acc[payment.method] || 0) + Number(payment.amount);
        return acc;
      }, {})).map(([method, amount]) => ({ method, amount })),
      sales: saleRows,
      cashTransactions: cashTransactions.map(item => ({
        id: item.id, type: item.type, amount: Number(item.amount), description: item.description,
        reference: item.reference, createdAt: item.createdAt.toISOString(),
      })),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Synthèse comptable indisponible." }, { status: 503 });
  }
}
