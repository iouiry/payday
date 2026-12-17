import { useRef, useState } from 'react';
import { clearAllData, DATA_TABLES, db, saveSettings } from '../db';
import { useSettings } from '../hooks';
import { Card, Field, PageHead, parseAmount } from '../components/ui';
import { CSV_COLUMNS, download, makeBackup, parseBackup, restoreBackup, toCsv } from '../lib/backup';
import { today } from '../lib/dates';
import { BACKGROUNDS, shrinkPhoto } from '../lib/backgrounds';

/** Pick what sits behind the glass: a painted preset, or a photo of your own (kept on this device). */
function BackgroundPicker({ current, photo }: { current: string; photo: string | null }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  async function pick(f: File | undefined) {
    if (!f) return;
    setBusy(true);
    setError('');
    try {
      const data = await shrinkPhoto(f, 1920, 0.82);
      await saveSettings({ background: 'photo', backgroundPhoto: data });
    } catch {
      setError('That picture could not be read. Try a JPEG or PNG.');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  return (
    <fieldset className="bg-picker">
      <legend>Background</legend>
      <p className="muted small">The glass stays; pick what shows through it. Your photo stays on this device.</p>
      <div className="bg-grid">
        {BACKGROUNDS.map((b) => (
          <label key={b.id} className="bg-tile">
            <input type="radio" name="bg" value={b.id} checked={current === b.id} onChange={() => saveSettings({ background: b.id })} />
            <span className="bg-swatch" data-swatch={b.id} aria-hidden="true" />
            <span className="bg-name">{b.label}</span>
          </label>
        ))}
        {photo && (
          <label className="bg-tile">
            <input type="radio" name="bg" value="photo" checked={current === 'photo'} onChange={() => saveSettings({ background: 'photo' })} />
            <span className="bg-swatch" aria-hidden="true" style={{ backgroundImage: `url("${photo}")` }} />
            <span className="bg-name">Your photo</span>
          </label>
        )}
      </div>
      <div className="btn-row">
        <button type="button" className="btn btn-sm" onClick={() => fileRef.current?.click()} disabled={busy}>
          {busy ? 'Preparing photo…' : photo ? 'Choose another photo' : 'Use my own photo'}
        </button>
        {photo && (
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => saveSettings({ backgroundPhoto: null, ...(current === 'photo' ? { background: 'room' } : {}) })}
          >
            Remove my photo
          </button>
        )}
        <input ref={fileRef} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => pick(e.target.files?.[0])} />
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}

export default function SettingsPage() {
  const s = useSettings();
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [confirmWipe, setConfirmWipe] = useState(false);

  const num = (v: string, key: 'typicalIncome' | 'monthlyBudget' | 'startingBalance') => {
    const n = parseAmount(v);
    if (!Number.isNaN(n)) saveSettings({ [key]: n });
  };

  async function exportJson() {
    const b = await makeBackup();
    download(`payday-backup-${today()}.json`, JSON.stringify(b, null, 2), 'application/json');
    setMsg('Backup saved to your downloads.');
  }

  async function exportCsv() {
    for (const t of DATA_TABLES) {
      const rows = (await db[t].toArray()) as unknown as Record<string, unknown>[];
      if (rows.length) download(`payday-${t}-${today()}.csv`, toCsv(rows, CSV_COLUMNS[t]), 'text/csv');
    }
    setMsg('CSV files saved to your downloads (one per list).');
  }

  async function importJson(file: File) {
    setErr('');
    try {
      const b = parseBackup(await file.text());
      if (!window.confirm('Replace everything on this device with this backup?')) return;
      await restoreBackup(b);
      setMsg('Backup restored.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not read that file.');
    }
  }

  return (
    <>
      <PageHead title="Settings" />
      <Card title="Money" icon="wallet">
        <div className="form-row cols-3">
          <Field label="Your first name" htmlFor="st-name" hint="For the Hello in the menu">
            <input id="st-name" defaultValue={s.name ?? ''} maxLength={30} onBlur={(e) => saveSettings({ name: e.target.value.trim() })} />
          </Field>
          <Field label="Currency" htmlFor="st-cur" hint="Three letters, like EUR or MAD">
            <input
              id="st-cur"
              defaultValue={s.currency}
              maxLength={3}
              onBlur={(e) => {
                const c = e.target.value.trim().toUpperCase();
                try {
                  new Intl.NumberFormat(undefined, { style: 'currency', currency: c });
                  saveSettings({ currency: c });
                } catch {
                  e.target.value = s.currency;
                }
              }}
            />
          </Field>
          <Field label="Typical income" htmlFor="st-inc">
            <input id="st-inc" inputMode="decimal" defaultValue={s.typicalIncome} onBlur={(e) => num(e.target.value, 'typicalIncome')} />
          </Field>
          <Field label="Live on per payday" htmlFor="st-bud" hint="Anything above this is set aside in the daily pace">
            <input id="st-bud" inputMode="decimal" defaultValue={s.monthlyBudget} onBlur={(e) => num(e.target.value, 'monthlyBudget')} />
          </Field>
          <Field label="Starting balance" htmlFor="st-bal">
            <input id="st-bal" inputMode="decimal" defaultValue={s.startingBalance} onBlur={(e) => num(e.target.value, 'startingBalance')} />
          </Field>
          <Field label="Balance counted from" htmlFor="st-bd">
            <input id="st-bd" type="date" defaultValue={s.startingDate} onBlur={(e) => e.target.value && saveSettings({ startingDate: e.target.value })} />
          </Field>
        </div>
      </Card>
      <Card title="Paydays" icon="income">
        <div className="form-row">
          <Field label="Pattern" htmlFor="st-pat">
            <select id="st-pat" value={s.incomePattern} onChange={(e) => saveSettings({ incomePattern: e.target.value as 'fixed' | 'irregular' })}>
              <option value="fixed">Same schedule every time</option>
              <option value="irregular">Dates change (learn from my payments)</option>
            </select>
          </Field>
          <Field label="About how often" htmlFor="st-every">
            <select id="st-every" value={s.incomeEveryDays} onChange={(e) => saveSettings({ incomeEveryDays: Number(e.target.value) })}>
              <option value={7}>Every week</option>
              <option value={14}>Every 2 weeks</option>
              <option value={28}>Every 4 weeks</option>
              <option value={30}>Every month</option>
            </select>
          </Field>
        </div>
      </Card>
      <Card title="Look" icon="overview">
        <label className="check">
          <input type="checkbox" checked={s.theme === 'dark'} onChange={(e) => saveSettings({ theme: e.target.checked ? 'dark' : 'light' })} /> Dark mode
        </label>
        <BackgroundPicker current={s.background ?? 'room'} photo={s.backgroundPhoto ?? null} />
      </Card>
      <Card title="Backup" icon="download">
        <p className="muted small">
          Your data lives only in this browser. Clearing the browser's site data, or losing the phone, loses it. Export a backup now and then and keep the file somewhere safe.
        </p>
        <div className="btn-row">
          <button type="button" className="btn btn-primary" onClick={exportJson}>
            Export backup (JSON)
          </button>
          <button type="button" className="btn btn-soft" onClick={exportCsv}>
            Export CSV for spreadsheets
          </button>
          <label className="btn btn-ghost file-btn">
            Import a backup
            <input type="file" accept="application/json,.json" onChange={(e) => e.target.files?.[0] && importJson(e.target.files[0])} />
          </label>
        </div>
        <p className="ok" role="status" aria-live="polite">
          {msg}
        </p>
        {err && (
          <p className="error" role="alert">
            {err}
          </p>
        )}
      </Card>
      <Card title="Start over" icon="bin">
        {confirmWipe ? (
          <div className="btn-row">
            <span>This deletes everything on this device. It cannot be undone.</span>
            <button
              type="button"
              className="btn btn-danger"
              onClick={async () => {
                await clearAllData();
                await saveSettings({ setupDone: false, isSample: false });
              }}
            >
              Delete everything
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setConfirmWipe(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <button type="button" className="btn btn-ghost" onClick={() => setConfirmWipe(true)}>
            Delete all my data…
          </button>
        )}
      </Card>
      <Card title="About" icon="shield">
        <p className="muted small">
          Payday is free and open source (MIT licence). It is a tracking tool, not financial advice: for loans, investments or taxes, talk to a professional. No data is ever sent anywhere: there is no server and no tracking.
        </p>
      </Card>
    </>
  );
}
