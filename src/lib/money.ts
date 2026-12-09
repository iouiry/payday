// Pure money maths. No database, no React: easy to unit test.
import type { Bill, Expense, Income, IncomePattern, Loan } from '../types';
import { addDays, addMonths, daysBetween, monthKey } from './dates';

/* ---------- Formatting ---------- */

export function formatMoney(n: number, currency: string, opts: { decimals?: boolean } = {}): string {
  const decimals = opts.decimals ?? !Number.isInteger(Math.round(n * 100) / 100);
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      minimumFractionDigits: decimals ? 2 : 0,
      maximumFractionDigits: decimals ? 2 : 0,
    }).format(n);
  } catch {
    return `${n.toFixed(decimals ? 2 : 0)} ${currency}`;
  }
}

/** Round to cents to avoid 0.1 + 0.2 style noise. */
export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function sum(ns: number[]): number {
  return round2(ns.reduce((a, b) => a + b, 0));
}

/* ---------- Payday prediction ---------- */

export interface PaydayPrediction {
  date: string;
  /** How sure we are, in days either side. */
  plusMinusDays: number;
  /** How the date was worked out. */
  basis: 'average-gap' | 'schedule';
  /** Number of past paydays used. */
  points: number;
  averageGapDays: number;
}

/**
 * Predict the next payday.
 * - fixed pattern: last payday + the usual interval (30 days = "same day next month").
 * - irregular: average gap between past paydays added to the latest one.
 *   With fewer than 3 paydays the estimate is rough (±3 days); otherwise the
 *   margin is the biggest difference between a real gap and the average.
 */
export function predictNextPayday(
  incomes: Pick<Income, 'date'>[],
  pattern: IncomePattern,
  everyDays: number,
): PaydayPrediction | null {
  const dates = [...new Set(incomes.map((i) => i.date))].sort();
  if (dates.length === 0) return null;
  const last = dates[dates.length - 1];
  const stepDate = (d: string) => (everyDays === 30 ? addMonths(d, 1) : addDays(d, everyDays));

  if (pattern === 'fixed') {
    return { date: stepDate(last), plusMinusDays: 0, basis: 'schedule', points: dates.length, averageGapDays: everyDays };
  }

  const gaps: number[] = [];
  for (let i = 1; i < dates.length; i++) gaps.push(daysBetween(dates[i - 1], dates[i]));
  if (gaps.length === 0) {
    return { date: stepDate(last), plusMinusDays: 3, basis: 'schedule', points: 1, averageGapDays: everyDays };
  }
  const avg = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  const rounded = Math.round(avg);
  const spread = Math.max(...gaps.map((g) => Math.abs(g - avg)));
  const plusMinus = dates.length < 3 ? 3 : Math.max(1, Math.ceil(spread));
  return { date: addDays(last, rounded), plusMinusDays: plusMinus, basis: 'average-gap', points: dates.length, averageGapDays: rounded };
}

/* ---------- Bills ---------- */

export function stepBill(date: string, cycle: Bill['cycle']): string {
  if (cycle === 'weekly') return addDays(date, 7);
  if (cycle === 'yearly') return addMonths(date, 12);
  return addMonths(date, 1);
}

/** Every date a bill charges between from and to (both included). */
export function billOccurrences(bill: Pick<Bill, 'nextDate' | 'cycle'>, from: string, to: string): string[] {
  const out: string[] = [];
  let d = bill.nextDate;
  // Walk forward from the stored date; also handles old "nextDate" values in the past.
  let guard = 0;
  while (d < from && guard++ < 2000) d = stepBill(d, bill.cycle);
  while (d <= to && guard++ < 4000) {
    out.push(d);
    d = stepBill(d, bill.cycle);
  }
  return out;
}

/** The first charge on or after `day`. */
export function nextCharge(bill: Pick<Bill, 'nextDate' | 'cycle'>, day: string): string {
  let d = bill.nextDate;
  let guard = 0;
  while (d < day && guard++ < 2000) d = stepBill(d, bill.cycle);
  return d;
}

export function monthlyCost(bill: Pick<Bill, 'amount' | 'cycle'>): number {
  if (bill.cycle === 'weekly') return round2((bill.amount * 52) / 12);
  if (bill.cycle === 'yearly') return round2(bill.amount / 12);
  return bill.amount;
}

/** Bills still to pay from `from` (included) up to the day before `payday`. */
export function billsDueBefore(bills: Bill[], from: string, payday: string): number {
  const end = addDays(payday, -1);
  if (end < from) return 0;
  return sum(bills.filter((b) => b.active).flatMap((b) => billOccurrences(b, from, end).map(() => b.amount)));
}

/* ---------- The current payment ("money left from this income") ---------- */

export interface CurrentIncome {
  income: Income | null;
  start: string | null;
  spent: number;
  lent: number;
  left: number;
}

/**
 * Everything dated on or after the last payment (up to today) is paid from it.
 * left = last payment − spending since − money lent since.
 */
export function currentIncome(incomes: Income[], expenses: Expense[], loans: Loan[], day: string): CurrentIncome {
  const past = incomes.filter((i) => i.date <= day).sort((a, b) => (a.date < b.date ? -1 : 1));
  if (past.length === 0) return { income: null, start: null, spent: 0, lent: 0, left: 0 };
  const startDate = past[past.length - 1].date;
  // If two payments land on the same day, count both.
  const sameDay = past.filter((i) => i.date === startDate);
  const amount = sum(sameDay.map((i) => i.amount));
  const inRange = (d: string) => d >= startDate && d <= day;
  const spent = sum(expenses.filter((e) => inRange(e.date)).map((e) => e.amount));
  const lent = sum(loans.filter((l) => inRange(l.date)).map((l) => l.amount));
  return {
    income: { ...sameDay[sameDay.length - 1], amount },
    start: startDate,
    spent,
    lent,
    left: round2(amount - spent - lent),
  };
}

export interface DailyPace {
  daysLeft: number;
  perDay: number;
  billsDue: number;
  spendable: number;
}

/**
 * How much can be spent per day until the next payday.
 * (money left − bills due before payday − money set aside) ÷ days until payday.
 * Today counts as a day; the payday itself does not.
 */
export function dailyPace(left: number, billsDue: number, day: string, nextPayday: string, setAside = 0): DailyPace {
  const daysLeft = Math.max(1, daysBetween(day, nextPayday));
  const spendable = round2(left - billsDue - setAside);
  return { daysLeft, billsDue, spendable, perDay: Math.max(0, Math.floor((spendable / daysLeft) * 100) / 100) };
}

/* ---------- Totals ---------- */

export function byCategory(expenses: Pick<Expense, 'category' | 'amount'>[]): { category: string; amount: number }[] {
  const m = new Map<string, number>();
  for (const e of expenses) m.set(e.category, (m.get(e.category) ?? 0) + e.amount);
  return [...m.entries()].map(([category, amount]) => ({ category, amount: round2(amount) })).sort((a, b) => b.amount - a.amount);
}

export interface MonthTotal {
  month: string; // YYYY-MM
  income: number;
  spent: number;
  lent: number;
  repaid: number;
  kept: number; // income − spent − lent
  categories: { category: string; amount: number }[];
}

/** Calendar-month totals, newest month first. */
export function monthTotals(expenses: Expense[], incomes: Income[], loans: Loan[]): MonthTotal[] {
  const months = new Set<string>();
  for (const x of [...expenses, ...incomes, ...loans]) months.add(monthKey(x.date));
  return [...months]
    .sort()
    .reverse()
    .map((month) => {
      const ex = expenses.filter((e) => monthKey(e.date) === month);
      const income = sum(incomes.filter((i) => monthKey(i.date) === month).map((i) => i.amount));
      const ln = loans.filter((l) => monthKey(l.date) === month);
      const spent = sum(ex.map((e) => e.amount));
      const lent = sum(ln.map((l) => l.amount));
      const repaid = sum(ln.map((l) => l.repaid));
      return { month, income, spent, lent, repaid, kept: round2(income - spent - lent), categories: byCategory(ex) };
    });
}

/** Total balance: start + all income − all spending − lent + paid back, from the starting date on. */
export function balance(start: number, startDate: string, expenses: Expense[], incomes: Income[], loans: Loan[]): number {
  const after = <T extends { date: string }>(xs: T[]) => xs.filter((x) => x.date >= startDate);
  return round2(
    start +
      sum(after(incomes).map((i) => i.amount)) -
      sum(after(expenses).map((e) => e.amount)) -
      sum(after(loans).map((l) => l.amount - l.repaid)),
  );
}
