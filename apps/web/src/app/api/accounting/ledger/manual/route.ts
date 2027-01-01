import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../../server/infrastructure/prisma";
import { getAuthenticatedSession } from "../../../../../server/auth/session";
import { postJournalEntry } from "../../../../../server/accounting/ledger";
import { hasTwoDecimalPlaces } from "../../../../../server/domain/money";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  entryDate: z.string().datetime(),
  description: z.string().trim().min(3).max(240),
  lines: z.array(z.object({
    accountCode: z.string().trim().min(1).max(12),
    debit: z.number().finite().min(0).max(1_000_000_000).refine(hasTwoDecimalPlaces),
    credit: z.number().finite().min(0).max(1_000_000_000).refine(hasTwoDecimalPlaces),
    label: z.string().trim().max(180).optional(),
  }).strict()).min(2).max(40),
}).strict();

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  if (!session.permissions.includes("accounting.write")) return NextResponse.json({ error: "Permission comptable insuffisante." }, { status: 403 });
  let input: z.infer<typeof schema>;
  try { input = schema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Écriture comptable invalide." }, { status: 400 }); }
  if (Math.round(input.lines.reduce((s,l)=>s+l.debit,0)*100)!==Math.round(input.lines.reduce((s,l)=>s+l.credit,0)*100) || input.lines.some(l=>(l.debit>0&&l.credit>0)||(l.debit===0&&l.credit===0))) {
    return NextResponse.json({ error: "L’écriture doit être équilibrée et chaque ligne doit porter un débit ou un crédit, pas les deux." }, { status: 400 });
  }
  const sourceId = randomUUID();
  const reference = "MAN-" + new Date(input.entryDate).toISOString().slice(0,10).replaceAll("-","") + "-" + sourceId.slice(0,8).toUpperCase();
  try {
    const entry = await prisma.$transaction(async tx => {
      const posted = await postJournalEntry(tx, {
        organizationId: session.company.id, sourceType: "MANUAL", sourceId, reference,
        description: input.description, entryDate: new Date(input.entryDate),
        lines: input.lines,
      });
      await tx.auditLog.create({ data: { organizationId: session.company.id, actorUserId: session.user.id, action: "ACCOUNTING_MANUAL_ENTRY_POSTED", resource: "JournalEntry", resourceId: posted.id, metadata: { reference, description: input.description, lineCount: input.lines.length } } });
      return posted;
    }, { isolationLevel: "Serializable", maxWait: 10_000, timeout: 15_000 });
    return NextResponse.json({ posted: true, entry }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "UNBALANCED_JOURNAL_ENTRY") return NextResponse.json({ error: "L’écriture n’est pas équilibrée." }, { status: 400 });
    if (code === "LEDGER_ACCOUNT_MISSING") return NextResponse.json({ error: "Un des comptes indiqués n’existe pas ou est inactif." }, { status: 400 });
    return NextResponse.json({ error: "Enregistrement de l’écriture comptable impossible." }, { status: 503 });
  }
}
