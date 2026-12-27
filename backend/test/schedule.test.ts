import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addMonths, monthsBetween } from '../src/common/dates.js';
import { normalizePhone, normalizePlotNo } from '../src/common/normalize.js';
import { installmentTotal, khataRows, monthSummary, unpaidMonths, type LiveSlip } from '../src/plots/schedule.js';

const sale = { advance: 200_000, installmentCount: 40, monthlyInstallment: 25_000, firstMonth: '2026-09' };
const slip = (month: string, paidOn: string, status: 'pending' | 'approved' = 'approved'): LiveSlip => ({
  kind: 'installment', month, amount: 25_000, paidOn, status,
});

test('installment total: 2,00,000 + 40 x 25,000 = 12,00,000', () => {
  assert.equal(installmentTotal(sale), 1_200_000);
});

test('unpaid installments carry forward: 25,000 then 50,000 then 75,000', () => {
  const totals = ['2026-09', '2026-10', '2026-11'].map((month) => {
    const { thisMonth, carryForward, total } = monthSummary(sale, [], month);
    return [thisMonth, carryForward, total];
  });
  assert.deepEqual(totals, [[25_000, 0, 25_000], [25_000, 25_000, 50_000], [25_000, 50_000, 75_000]]);
});

test('total to collect does not shrink when customers pay, and always equals received + pending + remaining', () => {
  const slips = [slip('2026-09', '2026-11-05'), slip('2026-10', '2026-11-20', 'pending')];
  const november = monthSummary(sale, slips, '2026-11');
  assert.equal(november.total, 75_000);
  assert.deepEqual([november.received, november.pending, november.remaining], [25_000, 25_000, 25_000]);
});

test('what remains in one month is the carry forward of the next', () => {
  const slips = [slip('2026-09', '2026-09-30'), slip('2026-10', '2026-12-01')];
  for (const month of ['2026-09', '2026-10', '2026-11', '2026-12', '2027-01']) {
    assert.equal(monthSummary(sale, slips, month).remaining, monthSummary(sale, slips, addMonths(month, 1)).carryForward, month);
  }
});

test('an installment paid early counts in the month it was received and is not due again', () => {
  const slips = [slip('2026-09', '2026-09-10'), slip('2026-10', '2026-09-10')];
  const september = monthSummary(sale, slips, '2026-09');
  assert.deepEqual([september.total, september.received, september.early], [25_000, 25_000, 25_000]);
  assert.equal(monthSummary(sale, slips, '2026-10').total, 0);
});

test('nothing is due before the first installment or after the last', () => {
  const short = { ...sale, installmentCount: 2 };
  assert.equal(monthSummary(short, [], '2026-08').total, 0);
  assert.deepEqual(monthSummary(short, [], '2027-03').thisMonth, 0);
  assert.deepEqual(monthSummary(short, [], '2027-03').carryForward, 50_000);
});

test('the oldest unpaid installment comes first, also after a rejection in the middle', () => {
  assert.deepEqual(unpaidMonths(sale, [slip('2026-09', '2026-09-10'), slip('2026-11', '2026-11-10')]).slice(0, 2), ['2026-10', '2026-12']);
});

test('the khata counts down from the total in the order the money came', () => {
  const rows = khataRows(1_200_000, [
    { ...slip('2026-10', '2026-10-05', 'pending'), slipNo: 1003 },
    { ...slip('2026-09', '2026-10-05'), slipNo: 1002 },
    { kind: 'advance', month: null, amount: 200_000, paidOn: '2026-09-01', status: 'approved', slipNo: 1001 },
  ]);
  assert.deepEqual(rows.map((row) => [row.slipNo, row.before, row.after, row.pending]), [
    [1001, 1_200_000, 1_000_000, false],
    [1002, 1_000_000, 975_000, false],
    [1003, 975_000, 950_000, true],
  ]);
});

test('months cross the year end', () => {
  assert.equal(addMonths('2026-11', 3), '2027-02');
  assert.equal(monthsBetween('2026-11', '2027-02'), 3);
});

test('phone and plot numbers are stored one way', () => {
  for (const phone of ['0300-1234567', '+92 300 1234567', '923001234567', '00923001234567']) {
    assert.equal(normalizePhone(phone), '03001234567');
  }
  assert.equal(normalizePlotNo(' 012-a '), '12-A');
});
