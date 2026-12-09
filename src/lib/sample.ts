// Made-up sample data so people can try the app. Clearly marked: the app shows a
// "Sample data" banner while it is loaded, and one click removes it.
import { clearAllData, db, saveSettings } from '../db';
import { addDays, addMonths, today, weekStart } from './dates';

export async function loadSampleData(currency: string): Promise<void> {
  const t = today();
  await clearAllData();

  // Irregular pay, roughly every 4 weeks.
  const paydays = [-86, -57, -29, -2].map((d) => addDays(t, d));
  const amounts = [1850, 1720, 1900, 1800];
  await db.incomes.bulkAdd(paydays.map((date, i) => ({ date, amount: amounts[i], note: 'Sample pay' })));

  const picks: [string, number, string][] = [
    ['groceries', 34.5, 'Supermarket'],
    ['dining', 12, 'Lunch with coworkers'],
    ['transport', 2.5, 'Bus ticket'],
    ['groceries', 8.2, 'Bread and fruit'],
    ['entertainment', 15, 'Cinema'],
    ['health', 9.9, 'Pharmacy'],
    ['clothing', 39, 'Shoes'],
    ['family', 50, 'Helped with groceries at home'],
    ['dining', 4.5, 'Coffee'],
    ['gifts', 25, 'Birthday gift'],
  ];
  const expenses = [];
  for (let d = -88; d <= 0; d += 2) {
    const [category, amount, note] = picks[((d + 88) / 2) % picks.length];
    const date = addDays(t, d);
    expenses.push({ date, amount, category, note, createdAt: `${date}T12:00:00.000Z` });
  }
  await db.expenses.bulkAdd(expenses);

  await db.bills.bulkAdd([
    { name: 'Phone plan', amount: 15, cycle: 'monthly', nextDate: addDays(t, 5), category: 'phone_internet', active: true },
    { name: 'Music streaming', amount: 6, cycle: 'monthly', nextDate: addDays(t, 12), category: 'subscriptions', active: true },
    { name: 'Gym', amount: 25, cycle: 'monthly', nextDate: addDays(t, 20), category: 'health', active: true },
    { name: 'Cloud storage', amount: 30, cycle: 'yearly', nextDate: addMonths(t, 4), category: 'subscriptions', active: true },
  ]);

  await db.budgets.bulkPut([
    { category: 'groceries', planned: 250 },
    { category: 'dining', planned: 80 },
    { category: 'transport', planned: 60 },
    { category: 'entertainment', planned: 40 },
    { category: 'clothing', planned: 50 },
  ]);

  await db.goals.bulkAdd([
    { name: 'Emergency fund', target: 3000, saved: 900, targetDate: addMonths(t, 10) },
    { name: 'New laptop', target: 900, saved: 320, targetDate: addMonths(t, 5) },
  ]);

  await db.loans.bulkAdd([
    { person: 'Sam (sample)', amount: 60, repaid: 20, date: addDays(t, -20), note: 'Concert ticket' },
    { person: 'Alex (sample)', amount: 30, repaid: 30, date: addDays(t, -45), note: 'Taxi' },
  ]);

  await db.wishes.bulkAdd([
    { name: 'Headphones', price: 120, saved: 45, photo: null, status: 'want', addedAt: addDays(t, -30), boughtAt: null },
    { name: 'Running shoes', price: 80, saved: 0, photo: null, status: 'want', addedAt: addDays(t, -10), boughtAt: null },
  ]);

  const mon = weekStart(t);
  await db.hours.bulkAdd([-3, -2, -1].map((w, i) => ({ weekStart: addDays(mon, w * 7), worked: [40, 34, 38][i] })));

  await saveSettings({
    setupDone: true,
    isSample: true,
    currency,
    typicalIncome: 1800,
    incomePattern: 'irregular',
    incomeEveryDays: 28,
    monthlyBudget: 1500,
    startingBalance: 400,
    startingDate: addDays(t, -90),
    hoursEnabled: true,
    hoursTarget: 40,
    hourlyRate: 11,
  });
}
