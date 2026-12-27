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
