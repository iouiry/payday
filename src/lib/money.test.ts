import { describe, expect, it } from 'vitest';
import type { Bill, Expense, Income, Loan } from '../types';
import { addMonths, weekStart } from './dates';
import {
  balance,
  billOccurrences,
  billsDueBefore,
  byCategory,
  currentIncome,
  dailyPace,
  monthTotals,
  nextCharge,
  predictNextPayday,
} from './money';

const exp = (date: string, amount: number, category = 'groceries'): Expense => ({ date, amount, category, note: '', createdAt: date });
const inc = (date: string, amount: number): Income => ({ date, amount, note: '' });
const loan = (date: string, amount: number, repaid = 0): Loan => ({ date, amount, repaid, person: 'Sam', note: '' });

describe('predictNextPayday', () => {
  it('returns null with no paydays', () => {
    expect(predictNextPayday([], 'irregular', 28)).toBeNull();
  });

  it('uses the usual interval when there is only one payday (rough, ±3 days)', () => {
    const p = predictNextPayday([inc('2026-01-10', 1000)], 'irregular', 28)!;
    expect(p.date).toBe('2026-02-07');
    expect(p.plusMinusDays).toBe(3);
    expect(p.basis).toBe('schedule');
  });

  it('averages the gaps between past paydays', () => {
    // gaps: 28, 30, 26 -> average 28
    const p = predictNextPayday(
      [inc('2026-01-01', 1), inc('2026-01-29', 1), inc('2026-02-28', 1), inc('2026-03-26', 1)],
      'irregular',
      30,
    )!;
    expect(p.averageGapDays).toBe(28);
    expect(p.date).toBe('2026-04-23');
    expect(p.plusMinusDays).toBe(2);
    expect(p.points).toBe(4);
  });

  it('is unsure (±3) with only two paydays', () => {
    const p = predictNextPayday([inc('2026-01-01', 1), inc('2026-01-29', 1)], 'irregular', 30)!;
    expect(p.date).toBe('2026-02-26');
    expect(p.plusMinusDays).toBe(3);
  });

  it('ignores order and duplicate dates', () => {
    const p = predictNextPayday([inc('2026-01-29', 1), inc('2026-01-01', 1), inc('2026-01-29', 1)], 'irregular', 30)!;
    expect(p.date).toBe('2026-02-26');
  });

  it('fixed monthly pay keeps the same day of the month', () => {
    const p = predictNextPayday([inc('2026-01-31', 1)], 'fixed', 30)!;
    expect(p.date).toBe('2026-02-28');
    expect(p.plusMinusDays).toBe(0);
  });

  it('fixed weekly pay adds 7 days', () => {
    expect(predictNextPayday([inc('2026-03-02', 1)], 'fixed', 7)!.date).toBe('2026-03-09');
  });
});

describe('dailyPace', () => {
  it('splits what is left after bills over the days until payday', () => {
    const p = dailyPace(1000, 100, '2026-05-01', '2026-05-11');
    expect(p.daysLeft).toBe(10);
    expect(p.spendable).toBe(900);
    expect(p.perDay).toBe(90);
  });

  it('subtracts money set aside', () => {
    expect(dailyPace(1000, 0, '2026-05-01', '2026-05-11', 500).perDay).toBe(50);
  });

  it('never goes below zero', () => {
    expect(dailyPace(50, 100, '2026-05-01', '2026-05-11').perDay).toBe(0);
  });

  it('treats a payday that is today or past as one day left', () => {
    expect(dailyPace(300, 0, '2026-05-11', '2026-05-11').daysLeft).toBe(1);
    expect(dailyPace(300, 0, '2026-05-12', '2026-05-11').perDay).toBe(300);
  });

  it('rounds down to the cent', () => {
    expect(dailyPace(100, 0, '2026-05-01', '2026-05-04').perDay).toBe(33.33);
  });
});

describe('currentIncome', () => {
  it('counts spending and lending since the last payment', () => {
    const r = currentIncome(
      [inc('2026-04-02', 900), inc('2026-05-01', 1000)],
      [exp('2026-04-30', 500), exp('2026-05-01', 20), exp('2026-05-03', 30.5), exp('2026-05-20', 99)],
      [loan('2026-05-02', 100)],
      '2026-05-10',
    );
    expect(r.start).toBe('2026-05-01');
    expect(r.spent).toBe(50.5);
    expect(r.lent).toBe(100);
    expect(r.left).toBe(849.5);
  });

  it('handles no income yet', () => {
    expect(currentIncome([], [exp('2026-05-01', 5)], [], '2026-05-02').income).toBeNull();
  });

  it('adds up two payments on the same day', () => {
    expect(currentIncome([inc('2026-05-01', 100), inc('2026-05-01', 50)], [], [], '2026-05-02').left).toBe(150);
  });
});

describe('monthTotals', () => {
  const expenses = [exp('2026-01-03', 10.1, 'dining'), exp('2026-01-20', 20.2), exp('2026-02-01', 5)];
  const incomes = [inc('2026-01-01', 100)];
  const loans = [loan('2026-01-15', 30, 10)];
  const months = monthTotals(expenses, incomes, loans);

  it('lists months newest first', () => {
    expect(months.map((m) => m.month)).toEqual(['2026-02', '2026-01']);
  });

  it('adds up income, spending and loans without float noise', () => {
    const jan = months[1];
    expect(jan.spent).toBe(30.3);
    expect(jan.income).toBe(100);
    expect(jan.lent).toBe(30);
    expect(jan.repaid).toBe(10);
    expect(jan.kept).toBe(39.7);
  });

  it('category totals add up to the month total', () => {
    for (const m of months) {
      expect(m.categories.reduce((a, c) => a + c.amount, 0)).toBeCloseTo(m.spent, 2);
    }
  });

  it('sorts categories biggest first', () => {
    expect(byCategory(expenses).map((c) => c.category)).toEqual(['groceries', 'dining']);
  });
});

describe('bills', () => {
  const bill: Bill = { name: 'Phone', amount: 20, cycle: 'monthly', nextDate: '2026-01-31', category: 'phone_internet', active: true };

  it('lists monthly charges, clamping short months', () => {
    expect(billOccurrences(bill, '2026-02-01', '2026-04-30')).toEqual(['2026-02-28', '2026-03-28', '2026-04-28']);
  });

  it('rolls an old next date forward', () => {
    expect(nextCharge({ nextDate: '2026-01-05', cycle: 'weekly' }, '2026-01-20')).toBe('2026-01-26');
  });

  it('only counts bills due before payday', () => {
    const b: Bill = { ...bill, nextDate: '2026-05-10' };
    expect(billsDueBefore([b], '2026-05-01', '2026-05-10')).toBe(0);
    expect(billsDueBefore([b], '2026-05-01', '2026-05-11')).toBe(20);
    expect(billsDueBefore([{ ...b, active: false }], '2026-05-01', '2026-05-11')).toBe(0);
  });
});

describe('balance and dates', () => {
  it('starts from the starting balance and ignores older rows', () => {
    expect(balance(500, '2026-01-01', [exp('2025-12-31', 99), exp('2026-01-02', 50)], [inc('2026-01-05', 100)], [loan('2026-01-03', 40, 15)])).toBe(525);
  });

  it('addMonths clamps to the end of the month', () => {
    expect(addMonths('2024-01-31', 1)).toBe('2024-02-29');
    expect(addMonths('2026-11-15', 2)).toBe('2027-01-15');
  });

  it('weekStart gives the Monday', () => {
    expect(weekStart('2026-12-09')).toBe('2026-12-07');
    expect(weekStart('2026-12-13')).toBe('2026-12-07');
    expect(weekStart('2026-12-14')).toBe('2026-12-14');
  });
});
