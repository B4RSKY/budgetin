import type { Transaction, TransactionType } from "../types/finance";

export interface TransactionTotals {
  income: number;
  expense: number;
  balance: number;
}

export function normalizeTransactionType(value: unknown): TransactionType | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();

  if (normalized === "income" || normalized === "pemasukan") return "income";
  if (normalized === "expense" || normalized === "pengeluaran") return "expense";
  return null;
}

export function calculateTransactionTotals(
  transactions: Pick<Transaction, "amount" | "type">[],
): TransactionTotals {
  const totals = transactions.reduce(
    (current, transaction) => {
      const amount = Math.abs(Number(transaction.amount) || 0);
      if (transaction.type === "income") current.income += amount;
      if (transaction.type === "expense") current.expense += amount;
      return current;
    },
    { income: 0, expense: 0 },
  );

  return { ...totals, balance: totals.income - totals.expense };
}
