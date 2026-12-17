// Export / import of everything as one JSON file, plus CSV export per table.
import { DATA_TABLES, db, type DataTable } from '../db';
import type { Settings } from '../types';
import { isBackgroundId, isSafePhoto } from './backgrounds';

export const BACKUP_FORMAT = 'payday-backup';
export const BACKUP_VERSION = 1;

export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
  settings: Settings | null;
  tables: Record<DataTable, unknown[]>;
}

export async function makeBackup(): Promise<Backup> {
  const tables = {} as Record<DataTable, unknown[]>;
  for (const t of DATA_TABLES) tables[t] = await db[t].toArray();
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    settings: (await db.settings.get('app')) ?? null,
    tables,
  };
}

export function parseBackup(text: string): Backup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This file is not valid JSON.');
  }
  const b = data as Partial<Backup>;
  if (!b || b.format !== BACKUP_FORMAT || typeof b.tables !== 'object' || b.tables === null) {
    throw new Error('This is not a Payday backup file.');
  }
  if ((b.version ?? 0) > BACKUP_VERSION) throw new Error('This backup comes from a newer version of Payday.');
  for (const t of DATA_TABLES) {
    const rows = (b.tables as Record<string, unknown>)[t];
    if (rows !== undefined && !Array.isArray(rows)) throw new Error(`The "${t}" part of the backup is damaged.`);
  }
  return b as Backup;
}

/** Replace everything on this device with the backup's contents. */
export async function restoreBackup(b: Backup): Promise<void> {
  await db.transaction('rw', [db.settings, ...DATA_TABLES.map((t) => db[t])], async () => {
    for (const t of DATA_TABLES) {
      await db[t].clear();
      const rows = b.tables[t] ?? [];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if (rows.length) await (db[t] as any).bulkAdd(rows);
    }
    if (b.settings) {
      // Older backups carry settings for the removed Work hours page; leave them out.
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { hoursEnabled, hoursTarget, hourlyRate, ...settings } = b.settings as Settings & Record<string, unknown>;
      // A background from a backup must be a known preset and a plain image, or it is dropped.
      if (!isBackgroundId(settings.background)) delete settings.background;
      if (settings.backgroundPhoto != null && !isSafePhoto(settings.backgroundPhoto)) settings.backgroundPhoto = null;
      if (settings.background === 'photo' && !settings.backgroundPhoto) delete settings.background;
      await db.settings.put({ ...settings, id: 'app' });
    }
  });
}

function csvCell(v: unknown): string {
  if (v === null || v === undefined) return '';
  const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
  // Guard against spreadsheet formula injection, then quote if needed.
  const safe = /^[=+\-@\t\r]/.test(s) && !/^-?\d/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv(rows: Record<string, unknown>[], columns?: string[]): string {
  const cols = columns ?? [...new Set(rows.flatMap((r) => Object.keys(r)))];
  return [cols.join(','), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(','))].join('\r\n') + '\r\n';
}

export const CSV_COLUMNS: Record<DataTable, string[]> = {
  expenses: ['date', 'amount', 'category', 'note'],
  incomes: ['date', 'amount', 'note'],
  bills: ['name', 'amount', 'cycle', 'nextDate', 'category', 'active'],
  budgets: ['category', 'planned'],
  goals: ['name', 'target', 'saved', 'targetDate'],
  loans: ['date', 'person', 'amount', 'repaid', 'note'],
  wishes: ['name', 'price', 'saved', 'status', 'addedAt', 'boughtAt'],
};

export function download(filename: string, content: string, type: string): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
