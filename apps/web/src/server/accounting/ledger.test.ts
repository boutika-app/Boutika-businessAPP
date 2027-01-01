import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Prisma } from "@prisma/client";
import { paymentAccountCode, postJournalEntry } from "./ledger";

function transactionMock() {
  const tx = {
    ledgerAccount: {
      createMany: vi.fn().mockResolvedValue({ count: 0 }),
      findMany: vi.fn().mockResolvedValue([{ id: "cash-account", code: "571" }, { id: "suspense-account", code: "471" }]),
    },
    journalEntry: {
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({ id: "entry-1", reference: "MAN-001" }),
    },
  };
  return tx as unknown as Prisma.TransactionClient & typeof tx;
}

describe("postJournalEntry", () => {
  let tx: ReturnType<typeof transactionMock>;
  beforeEach(() => { tx = transactionMock(); });

  it("refuses an unbalanced entry before writing journal lines", async () => {
    await expect(postJournalEntry(tx, {
      organizationId: "org-1", sourceType: "MANUAL", sourceId: "source-1",
      reference: "MAN-001", description: "Écriture déséquilibrée",
      lines: [{ accountCode: "571", debit: 100, credit: 0 }, { accountCode: "471", debit: 0, credit: 90 }],
    })).rejects.toThrow("UNBALANCED_JOURNAL_ENTRY");
    expect(tx.journalEntry.create).not.toHaveBeenCalled();
  });

  it("balances decimal amounts using integer minor units", async () => {
    await expect(postJournalEntry(tx, {
      organizationId: "org-1", sourceType: "MANUAL", sourceId: "decimal-source",
      reference: "MAN-DEC", description: "Montants décimaux",
      lines: [
        { accountCode: "571", debit: 0.1, credit: 0 },
        { accountCode: "571", debit: 0.2, credit: 0 },
        { accountCode: "471", debit: 0, credit: 0.3 },
      ],
    })).resolves.toEqual({ id: "entry-1", reference: "MAN-001" });
  });

  it("rejects journal values with fractions smaller than one cent", async () => {
    await expect(postJournalEntry(tx, {
      organizationId: "org-1", sourceType: "MANUAL", sourceId: "fraction-source",
      reference: "MAN-FRA", description: "Précision invalide",
      lines: [
        { accountCode: "571", debit: 10.001, credit: 0 },
        { accountCode: "471", debit: 0, credit: 10.001 },
      ],
    })).rejects.toThrow("UNBALANCED_JOURNAL_ENTRY");
  });

  it("is idempotent for an already posted source", async () => {
    tx.journalEntry.findFirst.mockResolvedValue({ id: "existing-entry", reference: "MAN-OLD" });
    const result = await postJournalEntry(tx, {
      organizationId: "org-1", sourceType: "MANUAL", sourceId: "same-source",
      reference: "MAN-NEW", description: "Rejeu",
      lines: [{ accountCode: "571", debit: 100, credit: 0 }, { accountCode: "471", debit: 0, credit: 100 }],
    });
    expect(result).toEqual({ id: "existing-entry", reference: "MAN-OLD" });
    expect(tx.journalEntry.create).not.toHaveBeenCalled();
  });

  it("posts a balanced entry with tenant-owned account ids", async () => {
    const result = await postJournalEntry(tx, {
      organizationId: "org-1", sourceType: "MANUAL", sourceId: "source-2",
      reference: "MAN-002", description: "Fond initial",
      lines: [{ accountCode: "571", debit: 250, credit: 0 }, { accountCode: "471", debit: 0, credit: 250 }],
    });
    expect(result).toEqual({ id: "entry-1", reference: "MAN-001" });
    expect(tx.journalEntry.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        status: "POSTED",
        lines: { create: [
          expect.objectContaining({ accountId: "cash-account", debit: 250, credit: 0 }),
          expect.objectContaining({ accountId: "suspense-account", debit: 0, credit: 250 }),
        ] },
      }),
    }));
  });
});

describe("paymentAccountCode", () => {
  it("routes each payment method to its dedicated ledger account", () => {
    expect(paymentAccountCode("CASH")).toBe("571");
    expect(paymentAccountCode("MOBILE_MONEY")).toBe("580");
    expect(paymentAccountCode("OTHER")).toBe("471");
    expect(paymentAccountCode("BANK_TRANSFER")).toBe("521");
  });
});
