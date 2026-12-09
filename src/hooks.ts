import { useLiveQuery } from 'dexie-react-hooks';
import { createContext, useContext } from 'react';
import { db } from './db';
import type { Settings } from './types';
import { formatMoney } from './lib/money';

export const SettingsContext = createContext<Settings | null>(null);

export function useSettings(): Settings {
  const s = useContext(SettingsContext);
  if (!s) throw new Error('Settings not loaded');
  return s;
}

/** Formatter in the user's currency. */
export function useMoney(): (n: number, decimals?: boolean) => string {
  const { currency } = useSettings();
  return (n, decimals) => formatMoney(n, currency, decimals === undefined ? {} : { decimals });
}

/** All the rows the money maths needs, kept live. */
export function useAll() {
  const expenses = useLiveQuery(() => db.expenses.orderBy('date').toArray(), []);
  const incomes = useLiveQuery(() => db.incomes.orderBy('date').toArray(), []);
  const loans = useLiveQuery(() => db.loans.orderBy('date').toArray(), []);
  const bills = useLiveQuery(() => db.bills.toArray(), []);
  const ready = !!(expenses && incomes && loans && bills);
  return { ready, expenses: expenses ?? [], incomes: incomes ?? [], loans: loans ?? [], bills: bills ?? [] };
}
