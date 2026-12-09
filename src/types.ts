// All money amounts are plain numbers in the user's currency.
// All dates are "YYYY-MM-DD" strings (local calendar days).

export type IncomePattern = 'fixed' | 'irregular';

export interface Settings {
  id: 'app';
  setupDone: boolean;
  name: string; // optional, for the "Hello, …" greeting
  currency: string; // ISO 4217 code, e.g. "EUR", "MAD", "USD"
  typicalIncome: number;
  incomePattern: IncomePattern;
  incomeEveryDays: number; // e.g. 30, 28, 14, 7
  monthlyBudget: number; // what the user plans to live on per payday
  startingBalance: number; // money they had on startingDate
  startingDate: string;
  theme: 'light' | 'dark';
  hoursEnabled: boolean;
  hoursTarget: number; // hours per week
  hourlyRate: number; // in the user's currency
  isSample: boolean; // true while the sample data is loaded
}

export interface Expense {
  id?: number;
  date: string;
  amount: number;
  category: string;
  note: string;
  createdAt: string;
}

export interface Income {
  id?: number;
  date: string;
  amount: number;
  note: string;
}

export type Cycle = 'weekly' | 'monthly' | 'yearly';

export interface Bill {
  id?: number;
  name: string;
  amount: number;
  cycle: Cycle;
  nextDate: string; // first upcoming charge
  category: string;
  active: boolean;
}

export interface BudgetPlan {
  category: string; // primary key
  planned: number;
}

export interface Goal {
  id?: number;
  name: string;
  target: number;
  saved: number;
  targetDate: string; // may be ""
}

export interface Loan {
  id?: number;
  person: string;
  amount: number;
  repaid: number;
  date: string;
  note: string;
}

export interface Wish {
  id?: number;
  name: string;
  price: number;
  saved: number;
  photo: string | null; // small JPEG data URL, stored on the device
  status: 'want' | 'bought';
  addedAt: string;
  boughtAt: string | null;
}

export interface HoursWeek {
  id?: number;
  weekStart: string; // Monday
  worked: number;
}
