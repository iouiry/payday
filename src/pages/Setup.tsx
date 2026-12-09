import { useState, type FormEvent } from 'react';
import { db, defaultSettings, saveSettings } from '../db';
import type { Settings } from '../types';
import { loadSampleData } from '../lib/sample';
import { Field, parseAmount } from '../components/ui';
import { today } from '../lib/dates';
import { Logo } from '../components/Icon';

const CURRENCIES = ['USD', 'EUR', 'GBP', 'MAD', 'CAD', 'AUD', 'CHF', 'JPY', 'INR', 'AED', 'SAR', 'EGP', 'DZD', 'TND', 'TRY', 'BRL', 'MXN', 'NGN', 'ZAR', 'PHP', 'IDR'];

interface GoalDraft {
  name: string;
  target: string;
  date: string;
}

export default function Setup({ existing }: { existing: Settings | null }) {
  const base = existing ?? defaultSettings();
  const [name, setName] = useState(base.name ?? '');
  const [currency, setCurrency] = useState(base.currency);
  const [pattern, setPattern] = useState(base.incomePattern);
  const [every, setEvery] = useState(String(base.incomeEveryDays));
  const [income, setIncome] = useState('');
  const [budget, setBudget] = useState('');
  const [balance, setBalance] = useState('');
  const [hours, setHours] = useState(false);
  const [rate, setRate] = useState('');
  const [goals, setGoals] = useState<GoalDraft[]>([{ name: 'Emergency fund', target: '', date: '' }]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const currencies = CURRENCIES.includes(currency) ? CURRENCIES : [currency, ...CURRENCIES];

  async function submit(e: FormEvent) {
    e.preventDefault();
    const inc = parseAmount(income || '0');
    const bud = budget ? parseAmount(budget) : inc;
    const bal = parseAmount(balance || '0');
    const r = parseAmount(rate || '0');
    if ([inc, bud, bal, r].some(Number.isNaN)) {
      setError('Amounts must be numbers, like 1500 or 1500.50.');
      return;
    }
    const goalRows = goals.filter((g) => g.name.trim() && g.target);
    if (goalRows.some((g) => Number.isNaN(parseAmount(g.target)))) {
      setError('Each goal needs a target amount, like 3000.');
      return;
    }
    setBusy(true);
    if (goalRows.length) {
      await db.goals.bulkAdd(goalRows.map((g) => ({ name: g.name.trim(), target: parseAmount(g.target), saved: 0, targetDate: g.date })));
    }
    await saveSettings({
      name: name.trim(),
      currency,
      incomePattern: pattern,
      incomeEveryDays: Number(every),
      typicalIncome: inc,
      monthlyBudget: bud,
      startingBalance: bal,
      startingDate: today(),
      hoursEnabled: hours,
      hourlyRate: r,
      isSample: false,
      setupDone: true,
    });
  }

  async function trySample() {
    setBusy(true);
    await loadSampleData(currency);
  }

  return (
    <div className="setup">
      <div className="setup-card card">
        <div className="brand brand-lg">
          <Logo size={40} />
          <div>
            <b>Payday</b>
            <span>Paydays, tracked</span>
          </div>
        </div>
        <p className="lead">Know where your money goes between one payday and the next.</p>
        <p className="muted small">
          Everything you type stays in this browser on this device. No account, no server. Use Settings → Export to keep a backup.
        </p>

        <button type="button" className="btn btn-soft wide" onClick={trySample} disabled={busy}>
          Just looking? Try it with sample data
        </button>

        <form onSubmit={submit} className="form-grid" noValidate>
          <h2>Set up your own</h2>
          <Field label="Your first name (optional)" htmlFor="s-name" hint="Only used to say hello.">
            <input id="s-name" value={name} maxLength={30} autoComplete="given-name" onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Currency" htmlFor="s-cur">
            <select id="s-cur" value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {currencies.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label="Money you have right now" htmlFor="s-bal" hint="Cash and bank together. Your starting balance.">
            <input id="s-bal" inputMode="decimal" value={balance} onChange={(e) => setBalance(e.target.value)} placeholder="0" />
          </Field>
          <fieldset className="field">
            <legend>How do you get paid?</legend>
            <div className="seg">
              <label>
                <input type="radio" name="pattern" checked={pattern === 'fixed'} onChange={() => setPattern('fixed')} /> Same schedule every time
              </label>
              <label>
                <input type="radio" name="pattern" checked={pattern === 'irregular'} onChange={() => setPattern('irregular')} /> Dates change
              </label>
            </div>
          </fieldset>
          <Field label="About how often?" htmlFor="s-every" hint={pattern === 'irregular' ? 'Payday will learn your real rhythm from the payments you record.' : undefined}>
            <select id="s-every" value={every} onChange={(e) => setEvery(e.target.value)}>
              <option value="7">Every week</option>
              <option value="14">Every 2 weeks</option>
              <option value="28">Every 4 weeks</option>
              <option value="30">Every month</option>
            </select>
          </Field>
          <Field label="Typical amount you get" htmlFor="s-inc">
            <input id="s-inc" inputMode="decimal" value={income} onChange={(e) => setIncome(e.target.value)} placeholder="e.g. 1800" />
          </Field>
          <Field label="What you want to live on per payday" htmlFor="s-bud" hint="Optional. The rest is what you could save.">
            <input id="s-bud" inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="e.g. 1500" />
          </Field>

          <fieldset className="field">
            <legend>Goals (optional)</legend>
            {goals.map((g, i) => (
              <div key={i} className="goal-draft">
                <input aria-label={`Goal ${i + 1} name`} value={g.name} placeholder="Name" onChange={(e) => setGoals(goals.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                <input aria-label={`Goal ${i + 1} target`} inputMode="decimal" value={g.target} placeholder="Target" onChange={(e) => setGoals(goals.map((x, j) => (j === i ? { ...x, target: e.target.value } : x)))} />
                <input aria-label={`Goal ${i + 1} date`} type="date" value={g.date} onChange={(e) => setGoals(goals.map((x, j) => (j === i ? { ...x, date: e.target.value } : x)))} />
              </div>
            ))}
            {goals.length < 4 && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setGoals([...goals, { name: '', target: '', date: '' }])}>
                + Another goal
              </button>
            )}
          </fieldset>

          <label className="check">
            <input type="checkbox" checked={hours} onChange={(e) => setHours(e.target.checked)} /> I'm paid by the hour (adds a Work hours page)
          </label>
          {hours && (
            <Field label={`Hourly rate (${currency})`} htmlFor="s-rate">
              <input id="s-rate" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="e.g. 12" />
            </Field>
          )}

          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn btn-primary wide" disabled={busy}>
            Start
          </button>
        </form>
      </div>
    </div>
  );
}
