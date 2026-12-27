import { addMonths, monthOf, monthsBetween } from '../common/dates.js';
import type { PaymentKind, PaymentStatus } from './plots.schemas.js';

export interface SaleTerms {
  advance: number;
  installmentCount: number;
  monthlyInstallment: number;
  firstMonth: string;
}

/** A pending or approved slip. Rejected slips never reach these functions. */
export interface LiveSlip {
  kind: PaymentKind;
  month: string | null;
  amount: number;
  paidOn: string;
  status: PaymentStatus;
}

export const installmentTotal = (sale: SaleTerms): number =>
  sale.advance + sale.installmentCount * sale.monthlyInstallment;

export const scheduleMonths = (sale: SaleTerms): string[] =>
  Array.from({ length: sale.installmentCount }, (_, index) => addMonths(sale.firstMonth, index));

/** Installments whose month has fully passed by `month`. */
export const installmentsDueBefore = (sale: SaleTerms, month: string): number =>
  Math.min(sale.installmentCount, Math.max(0, monthsBetween(sale.firstMonth, month)));

/** Months not collected yet, oldest first. */
export function unpaidMonths(sale: SaleTerms, slips: LiveSlip[]): string[] {
  const collected = new Set(slips.map((slip) => slip.month));
  return scheduleMonths(sale).filter((month) => !collected.has(month));
}

export interface Progress {
  installmentCount: number;
  paidCount: number;
  pendingCount: number;
  total: number;
  paidAmount: number;
  pendingAmount: number;
  remainingAmount: number;
  overdueCount: number;
}

export interface SlipTotals {
  paidCount: number;
  pendingCount: number;
  paidAmount: number;
  pendingAmount: number;
  /** Installments of earlier months that are already collected. */
  collectedBeforeThisMonth: number;
}

export function progressOf(sale: SaleTerms, slips: SlipTotals, currentMonth: string): Progress {
  const total = installmentTotal(sale);
  return {
    installmentCount: sale.installmentCount,
    paidCount: slips.paidCount,
    pendingCount: slips.pendingCount,
    total,
    paidAmount: slips.paidAmount,
    pendingAmount: slips.pendingAmount,
    remainingAmount: total - slips.paidAmount - slips.pendingAmount,
    overdueCount: installmentsDueBefore(sale, currentMonth) - slips.collectedBeforeThisMonth,
  };
}

export function slipTotals(slips: LiveSlip[], currentMonth: string): SlipTotals {
  const totals: SlipTotals = { paidCount: 0, pendingCount: 0, paidAmount: 0, pendingAmount: 0, collectedBeforeThisMonth: 0 };
  for (const slip of slips) {
    const installment = slip.kind === 'installment';
    if (slip.status === 'approved') {
      totals.paidAmount += slip.amount;
      if (installment) totals.paidCount += 1;
    } else {
      totals.pendingAmount += slip.amount;
      if (installment) totals.pendingCount += 1;
    }
    if (installment && slip.month! < currentMonth) totals.collectedBeforeThisMonth += 1;
  }
  return totals;
}

export interface MonthSummary {
  thisMonth: number;
  carryForward: number;
  total: number;
  received: number;
  pending: number;
  remaining: number;
  remainingThisMonth: number;
  remainingCarryForward: number;
  /** Collected this month, but for installments of later months. Not part of `total`. */
  early: number;
  /** Plot advances collected this month. Not part of `total`. */
  advance: number;
  /** Collected in an earlier month and still waiting for approval. */
  pendingFromBefore: number;
}

export const emptySummary = (): MonthSummary => ({
  thisMonth: 0, carryForward: 0, total: 0, received: 0, pending: 0, remaining: 0,
  remainingThisMonth: 0, remainingCarryForward: 0, early: 0, advance: 0, pendingFromBefore: 0,
});

/**
 * One sale's part of the dashboard for `month`.
 *
 * `total` is what was open when the month began, so it does not shrink as
 * customers pay. Always: total = received + pending + remaining, and the
 * remaining of one month is the carry forward of the next.
 */
export function monthSummary(sale: SaleTerms, slips: LiveSlip[], month: string): MonthSummary {
  const summary = emptySummary();
  const byMonth = new Map<string, LiveSlip>();
  for (const slip of slips) {
    const collectedIn = monthOf(slip.paidOn);
    if (slip.status === 'pending' && collectedIn < month) summary.pendingFromBefore += slip.amount;
    if (slip.kind === 'advance') {
      if (collectedIn === month) summary.advance += slip.amount;
    } else {
      byMonth.set(slip.month!, slip);
      if (collectedIn === month && slip.month! > month) summary.early += slip.amount;
    }
  }

  const amount = sale.monthlyInstallment;
  for (const dueMonth of scheduleMonths(sale)) {
    if (dueMonth > month) break;
    const slip = byMonth.get(dueMonth);
    const collectedIn = slip && monthOf(slip.paidOn);
    if (collectedIn && collectedIn < month) continue;

    const current = dueMonth === month;
    if (current) summary.thisMonth += amount;
    else summary.carryForward += amount;

    if (slip && collectedIn === month) {
      if (slip.status === 'approved') summary.received += amount;
      else summary.pending += amount;
    } else {
      summary.remaining += amount;
      if (current) summary.remainingThisMonth += amount;
      else summary.remainingCarryForward += amount;
    }
  }
  summary.total = summary.thisMonth + summary.carryForward;
  return summary;
}

export interface KhataRow {
  slipNo: number;
  paidOn: string;
  amount: number;
  /** What was left before and after this payment. */
  before: number;
  after: number;
  pending: boolean;
}

/** The rows of the paper ledger: one per slip, in the order the money came, counting down from the total. */
export function khataRows(total: number, slips: (LiveSlip & { slipNo: number })[]): KhataRow[] {
  let left = total;
  return [...slips]
    .sort((a, b) => a.paidOn.localeCompare(b.paidOn) || a.slipNo - b.slipNo)
    .map(({ slipNo, paidOn, amount, status }) => {
      const before = left;
      left -= amount;
      return { slipNo, paidOn, amount, before, after: left, pending: status === 'pending' };
    });
}
