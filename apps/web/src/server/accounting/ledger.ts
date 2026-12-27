import { Prisma } from "@prisma/client";

type JournalLineInput = {
  accountCode: string;
  debit: number;
  credit: number;
  label?: string;
};

type JournalInput = {
  organizationId: string;
  sourceType: string;
  sourceId: string;
  reference: string;
  description: string;
  entryDate?: Date;
  lines: JournalLineInput[];
};

export async function postJournalEntry(tx: Prisma.TransactionClient, input: JournalInput) {
  const existing = await tx.journalEntry.findFirst({
    where: { organizationId: input.organizationId, sourceType: input.sourceType, sourceId: input.sourceId },
    select: { id: true, reference: true },
  });
  if (existing) return existing;

  const debit = Math.round(input.lines.reduce((sum, line) => sum + line.debit, 0) * 100);
  const credit = Math.round(input.lines.reduce((sum, line) => sum + line.credit, 0) * 100);
  if (input.lines.length < 2 || debit <= 0 || debit !== credit || input.lines.some(line =>
    !Number.isFinite(line.debit) || !Number.isFinite(line.credit) ||
    line.debit < 0 || line.credit < 0 || (line.debit > 0 && line.credit > 0) ||
    (line.debit === 0 && line.credit === 0)
  )) throw new Error("UNBALANCED_JOURNAL_ENTRY");

  const codes = [...new Set(input.lines.map(line => line.accountCode))];
  const accounts = await tx.ledgerAccount.findMany({
    where: { organizationId: input.organizationId, code: { in: codes }, isActive: true },
    select: { id: true, code: true },
  });
  const accountIds = new Map(accounts.map(account => [account.code, account.id]));
  if (accountIds.size !== codes.length) throw new Error("LEDGER_ACCOUNT_MISSING");

  return tx.journalEntry.create({
    data: {
      organizationId: input.organizationId,
      sourceType: input.sourceType,
      sourceId: input.sourceId,
      reference: input.reference,
      description: input.description,
      entryDate: input.entryDate ?? new Date(),
      status: "POSTED",
      postedAt: new Date(),
      lines: {
        create: input.lines.map(line => ({
          accountId: accountIds.get(line.accountCode)!,
          label: line.label ?? null,
          debit: line.debit,
          credit: line.credit,
        })),
      },
    },
    select: { id: true, reference: true },
  });
}

export function paymentAccountCode(method: string) {
  if (method === "CASH") return "571";
  if (method === "MOBILE_MONEY") return "580";
  return "521";
}
