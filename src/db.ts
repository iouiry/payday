// Local database in the browser (IndexedDB via Dexie). Nothing is ever sent anywhere.
import Dexie, { type EntityTable } from 'dexie';
import type { Bill, BudgetPlan, Expense, Goal, HoursWeek, Income, Loan, Settings, Wish } from './types';
import { today } from './lib/dates';

export class PaydayDB extends Dexie {
  settings!: EntityTable<Settings, 'id'>;
  expenses!: EntityTable<Expense, 'id'>;
  incomes!: EntityTable<Income, 'id'>;
  bills!: EntityTable<Bill, 'id'>;
  budgets!: EntityTable<BudgetPlan, 'category'>;
  goals!: EntityTable<Goal, 'id'>;
  loans!: EntityTable<Loan, 'id'>;
  wishes!: EntityTable<Wish, 'id'>;
  hours!: EntityTable<HoursWeek, 'id'>;

  constructor() {
    super('payday');
    this.version(1).stores({
      settings: 'id',
      expenses: '++id, date, category',
      incomes: '++id, date',
      bills: '++id, nextDate',
      budgets: 'category',
      goals: '++id',
      loans: '++id, date, person',
      wishes: '++id, status',
      hours: '++id, &weekStart',
    });
  }
}

export const db = new PaydayDB();

export const DATA_TABLES = ['expenses', 'incomes', 'bills', 'budgets', 'goals', 'loans', 'wishes', 'hours'] as const;
export type DataTable = (typeof DATA_TABLES)[number];

export function defaultSettings(): Settings {
  return {
    id: 'app',
    setupDone: false,
    currency: guessCurrency(),
    typicalIncome: 0,
    incomePattern: 'irregular',
    incomeEveryDays: 30,
    monthlyBudget: 0,
    startingBalance: 0,
    startingDate: today(),
    theme: window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
    hoursEnabled: false,
    hoursTarget: 40,
    hourlyRate: 0,
    isSample: false,
  };
}

function guessCurrency(): string {
  try {
    const region = new Intl.Locale(navigator.language).maximize().region;
    const map: Record<string, string> = {
      US: 'USD', GB: 'GBP', MA: 'MAD', CA: 'CAD', AU: 'AUD', JP: 'JPY', IN: 'INR', CH: 'CHF', DZ: 'DZD', TN: 'TND',
      EG: 'EGP', SA: 'SAR', AE: 'AED', TR: 'TRY', BR: 'BRL', MX: 'MXN', NG: 'NGN', ZA: 'ZAR', PH: 'PHP', ID: 'IDR',
    };
    const euro = ['FR', 'DE', 'ES', 'IT', 'NL', 'BE', 'PT', 'IE', 'AT', 'FI', 'GR', 'LU', 'SK', 'SI', 'EE', 'LV', 'LT', 'HR', 'CY', 'MT'];
    if (region && map[region]) return map[region];
    if (region && euro.includes(region)) return 'EUR';
  } catch {
    /* fall through */
  }
  return 'USD';
}

export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  const cur = (await db.settings.get('app')) ?? defaultSettings();
  await db.settings.put({ ...cur, ...patch, id: 'app' });
}

export async function clearAllData(): Promise<void> {
  await db.transaction('rw', DATA_TABLES.map((t) => db[t]), async () => {
    for (const t of DATA_TABLES) await db[t].clear();
  });
}
