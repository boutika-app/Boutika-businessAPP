import { NextResponse } from "next/server";
import { prisma } from "../../../../server/infrastructure/prisma";
import { getAuthenticatedSession } from "../../../../server/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  if (!session.permissions.includes("reports.read")) return NextResponse.json({ error: "Permission insuffisante." }, { status: 403 });
  try {
    const organizationId = session.company.id;
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const [productsCount, categoriesCount, products, sales, recentSales, recentMovements] = await Promise.all([
      prisma.product.count({ where: { organizationId, status: "ACTIVE", isDemo: false } }),
      prisma.category.count({ where: { organizationId } }),
      prisma.product.findMany({
        where: { organizationId, status: "ACTIVE", isDemo: false },
        select: { id: true, name: true, sku: true, stockQuantity: true, minimumStock: true, purchasePrice: true },
      }),
      prisma.sale.count({ where: { organizationId, isDemo: false, createdAt: { gte: since } } }),
      prisma.sale.findMany({
        where: { organizationId, isDemo: false, createdAt: { gte: since } },
        include: { items: { select: { quantity: true, unitPrice: true } } },
      }),
      prisma.stockMovement.findMany({
        where: { organizationId, isDemo: false },
        orderBy: { createdAt: "desc" },
        take: 5,
        include: { product: { select: { name: true, sku: true } } },
      }),
    ]);
    const lowStock = products.filter(p => p.stockQuantity.lessThanOrEqualTo(p.minimumStock));
    const inventoryCost = products.reduce((sum, p) => sum + Number(p.stockQuantity) * Number(p.purchasePrice), 0);
    const revenue = recentSales.reduce((sum, sale) =>
      sum + sale.items.reduce((itemsSum, item) => itemsSum + Number(item.quantity) * Number(item.unitPrice), 0), 0);
    const response = NextResponse.json({
      period: "30 derniers jours",
      metrics: { productsCount, categoriesCount, lowStockCount: lowStock.length, salesCount: sales, revenue, inventoryCost },
      lowStock: lowStock.slice(0, 6).map(p => ({ id: p.id, name: p.name, sku: p.sku, quantity: Number(p.stockQuantity), minimum: Number(p.minimumStock) })),
      recentMovements: recentMovements.map(m => ({ id: m.id, type: m.type, quantity: Number(m.quantity), product: m.product.name, sku: m.product.sku, createdAt: m.createdAt.toISOString() })),
    });
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch {
    return NextResponse.json({ error: "Indicateurs du tableau de bord indisponibles." }, { status: 503 });
  }
}
