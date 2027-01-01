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
  await tx.ledgerAccount.createMany({
    data: [
      { organizationId: input.organizationId, code: "31", name: "Stocks de marchandises", type: "ASSET", isSystem: true },
      { organizationId: input.organizationId, code: "401", name: "Fournisseurs", type: "LIABILITY", isSystem: true },
      { organizationId: input.organizationId, code: "411", name: "Clients", type: "ASSET", isSystem: true },
      { organizationId: input.organizationId, code: "521", name: "Banques", type: "ASSET", isSystem: true },
      { organizationId: input.organizationId, code: "571", name: "Caisse espèces", type: "ASSET", isSystem: true },
      { organizationId: input.organizationId, code: "580", name: "Mobile Money", type: "ASSET", isSystem: true },
      { organizationId: input.organizationId, code: "601", name: "Achats de marchandises", type: "EXPENSE", isSystem: true },
      { organizationId: input.organizationId, code: "603", name: "Variation des stocks", type: "EXPENSE", isSystem: true },
      { organizationId: input.organizationId, code: "613", name: "Locations et loyers", type: "EXPENSE", isSystem: true },
      { organizationId: input.organizationId, code: "625", name: "Transports et déplacements", type: "EXPENSE", isSystem: true },
      { organizationId: input.organizationId, code: "626", name: "Télécommunications et services", type: "EXPENSE", isSystem: true },
      { organizationId: input.organizationId, code: "635", name: "Impôts, taxes et versements assimilés", type: "EXPENSE", isSystem: true },
      { organizationId: input.organizationId, code: "661", name: "Charges de personnel", type: "EXPENSE", isSystem: true },
      { organizationId: input.organizationId, code: "701", name: "Ventes de marchandises", type: "REVENUE", isSystem: true },
      { organizationId: input.organizationId, code: "445", name: "Taxes sur le chiffre d’affaires", type: "LIABILITY", isSystem: true },
      { organizationId: input.organizationId, code: "471", name: "Compte d’attente et apports de caisse", type: "EQUITY", isSystem: true },
      { organizationId: input.organizationId, code: "658", name: "Écarts de caisse", type: "EXPENSE", isSystem: true },
      { organizationId: input.organizationId, code: "758", name: "Produits divers et écarts positifs", type: "REVENUE", isSystem: true },
    ],
    skipDuplicates: true,
  });
  const existing = await tx.journalEntry.findFirst({
    where: { organizationId: input.organizationId, sourceType: input.sourceType, sourceId: input.sourceId },
    select: { id: true, reference: true },
  });
  if (existing) return existing;

  const minorUnits = (amount: number) => Math.round(amount * 100);
  const invalidAmount = input.lines.some(line =>
    !Number.isFinite(line.debit) || !Number.isFinite(line.credit) ||
    line.debit < 0 || line.credit < 0 ||
    Math.abs(line.debit * 100 - minorUnits(line.debit)) > 1e-7 ||
    Math.abs(line.credit * 100 - minorUnits(line.credit)) > 1e-7 ||
    (line.debit > 0 && line.credit > 0) ||
    (line.debit === 0 && line.credit === 0) ||
    !Number.isSafeInteger(minorUnits(line.debit)) ||
    !Number.isSafeInteger(minorUnits(line.credit))
  );
  const debit = input.lines.reduce((sum, line) => sum + minorUnits(line.debit), 0);
  const credit = input.lines.reduce((sum, line) => sum + minorUnits(line.credit), 0);
  if (input.lines.length < 2 || invalidAmount || !Number.isSafeInteger(debit) || !Number.isSafeInteger(credit) || debit <= 0 || debit !== credit) {
    throw new Error("UNBALANCED_JOURNAL_ENTRY");
  }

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
  if (method === "OTHER") return "471";
  return "521";
}
