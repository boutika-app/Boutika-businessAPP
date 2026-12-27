import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../server/infrastructure/prisma";
import { getAuthenticatedSession } from "../../../../server/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  if (!session.permissions.includes("reports.read")) return NextResponse.json({ error: "Permission insuffisante." }, { status: 403 });

  const fromValue = request.nextUrl.searchParams.get("from");
  const toValue = request.nextUrl.searchParams.get("to");
  const from = fromValue ? new Date(fromValue) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const to = toValue ? new Date(toValue) : new Date();
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from > to || to.getTime() - from.getTime() > 366 * 86400000) {
    return NextResponse.json({ error: "Période invalide." }, { status: 400 });
  }

  try {
    await prisma.ledgerAccount.createMany({
      data: [
        { organizationId: session.company.id, code: "31", name: "Stocks de marchandises", type: "ASSET", isSystem: true },
        { organizationId: session.company.id, code: "401", name: "Fournisseurs", type: "LIABILITY", isSystem: true },
        { organizationId: session.company.id, code: "411", name: "Clients", type: "ASSET", isSystem: true },
        { organizationId: session.company.id, code: "521", name: "Banques", type: "ASSET", isSystem: true },
        { organizationId: session.company.id, code: "571", name: "Caisse espèces", type: "ASSET", isSystem: true },
        { organizationId: session.company.id, code: "580", name: "Mobile Money", type: "ASSET", isSystem: true },
        { organizationId: session.company.id, code: "601", name: "Achats de marchandises", type: "EXPENSE", isSystem: true },
        { organizationId: session.company.id, code: "603", name: "Variation des stocks", type: "EXPENSE", isSystem: true },
        { organizationId: session.company.id, code: "625", name: "Transports et déplacements", type: "EXPENSE", isSystem: true },
        { organizationId: session.company.id, code: "661", name: "Charges de personnel", type: "EXPENSE", isSystem: true },
        { organizationId: session.company.id, code: "701", name: "Ventes de marchandises", type: "REVENUE", isSystem: true },
        { organizationId: session.company.id, code: "445", name: "Taxes sur le chiffre d’affaires", type: "LIABILITY", isSystem: true },
        { organizationId: session.company.id, code: "471", name: "Compte d’attente et apports de caisse", type: "EQUITY", isSystem: true },
        { organizationId: session.company.id, code: "658", name: "Écarts de caisse", type: "EXPENSE", isSystem: true },
        { organizationId: session.company.id, code: "758", name: "Produits divers et écarts positifs", type: "REVENUE", isSystem: true },
      ],
      skipDuplicates: true,
    });
    const [accounts, entries] = await Promise.all([
      prisma.ledgerAccount.findMany({
        where: { organizationId: session.company.id, isActive: true },
        include: { lines: { where: { entry: { organizationId: session.company.id, status: "POSTED", entryDate: { gte: from, lte: to } } }, select: { debit: true, credit: true } } },
        orderBy: { code: "asc" },
      }),
      prisma.journalEntry.findMany({
        where: { organizationId: session.company.id, status: "POSTED", entryDate: { gte: from, lte: to } },
        include: {
          lines: {
            include: { account: { select: { code: true, name: true, type: true } } },
          },
        },
        orderBy: [{ entryDate: "desc" }, { reference: "desc" }],
        take: 250,
      }),
    ]);
    const accountRows = accounts.map(account => ({
      id: account.id, code: account.code, name: account.name, type: account.type,
      debit: account.lines.reduce((sum, line) => sum + Number(line.debit), 0),
      credit: account.lines.reduce((sum, line) => sum + Number(line.credit), 0),
    }));
    const entryRows = entries.map(entry => {
      const debit = entry.lines.reduce((sum, line) => sum + Number(line.debit), 0);
      const credit = entry.lines.reduce((sum, line) => sum + Number(line.credit), 0);
      return {
        id: entry.id, reference: entry.reference, description: entry.description, entryDate: entry.entryDate.toISOString(),
        debit, credit, balanced: Math.abs(debit - credit) < 0.005,
        lines: entry.lines.map(line => ({ accountCode: line.account.code, accountName: line.account.name, label: line.label, debit: Number(line.debit), credit: Number(line.credit) })),
      };
    });
    return NextResponse.json({ period: { from: from.toISOString(), to: to.toISOString() }, accounts: accountRows, entries: entryRows, totals: { debit: entryRows.reduce((sum, entry) => sum + entry.debit, 0), credit: entryRows.reduce((sum, entry) => sum + entry.credit, 0), entryCount: entryRows.length } }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Grand livre indisponible." }, { status: 503 });
  }
}
