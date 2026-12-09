import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { clearAllData, db } from '../db';
import { makeBackup, parseBackup, restoreBackup, toCsv } from './backup';

describe('backup', () => {
  it('round-trips everything through a JSON file', async () => {
    await clearAllData();
    await db.expenses.add({ date: '2026-05-01', amount: 12.5, category: 'dining', note: 'Lunch', createdAt: 'x' });
    await db.incomes.add({ date: '2026-05-01', amount: 1000, note: '' });
    await db.budgets.put({ category: 'dining', planned: 80 });

    const text = JSON.stringify(await makeBackup());
    await clearAllData();
    expect(await db.expenses.count()).toBe(0);

    await restoreBackup(parseBackup(text));
    expect(await db.expenses.toArray()).toMatchObject([{ amount: 12.5, note: 'Lunch' }]);
    expect(await db.incomes.count()).toBe(1);
    expect(await db.budgets.get('dining')).toMatchObject({ planned: 80 });
  });

  it('refuses files that are not Payday backups', () => {
    expect(() => parseBackup('not json')).toThrow(/not valid JSON/);
    expect(() => parseBackup('{"hello":1}')).toThrow(/not a Payday backup/);
    expect(() => parseBackup('{"format":"payday-backup","version":99,"tables":{}}')).toThrow(/newer version/);
  });
});

describe('toCsv', () => {
  it('quotes commas and quotes, and defuses spreadsheet formulas', () => {
    const csv = toCsv([{ note: 'a, "b"', amount: 5 }, { note: '=HYPERLINK("x")', amount: -3 }], ['note', 'amount']);
    expect(csv).toBe('note,amount\r\n"a, ""b""",5\r\n"\'=HYPERLINK(""x"")",-3\r\n');
  });
});
