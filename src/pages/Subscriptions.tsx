import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type FormEvent } from 'react';
import { db } from '../db';
import { useMoney } from '../hooks';
import type { Bill, Cycle } from '../types';
import { CategorySelect, Card, DeleteButton, Empty, Field, PageHead, parseAmount } from '../components/ui';
import { categoryEmoji } from '../lib/categories';
import { daysBetween, niceDate, today } from '../lib/dates';
import { monthlyCost, nextCharge, round2, stepBill, sum } from '../lib/money';

const CYCLE_LABEL: Record<Cycle, string> = { weekly: 'week', monthly: 'month', yearly: 'year' };

function BillForm({ initial, onDone }: { initial?: Bill; onDone?: () => void }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '');
  const [cycle, setCycle] = useState<Cycle>(initial?.cycle ?? 'monthly');
  const [nextDate, setNextDate] = useState(initial?.nextDate ?? today());
  const [category, setCategory] = useState(initial?.category ?? 'subscriptions');
  const [error, setError] = useState('');
  const idp = initial ? `b${initial.id}` : 'bnew';

  async function submit(e: FormEvent) {
    e.preventDefault();
    const a = parseAmount(amount);
    if (!name.trim() || Number.isNaN(a) || a <= 0 || !nextDate) {
      setError('Fill in a name, an amount and the next charge date.');
      return;
    }
    setError('');
    const row = { name: name.trim(), amount: a, cycle, nextDate, category, active: initial?.active ?? true };
    if (initial?.id) await db.bills.update(initial.id, row);
    else {
      await db.bills.add(row);
      setName('');
      setAmount('');
    }
    onDone?.();
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className="form-row">
        <Field label="Name" htmlFor={`${idp}-n`}>
          <input id={`${idp}-n`} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="e.g. Phone plan" />
        </Field>
        <Field label="Amount" htmlFor={`${idp}-a`}>
          <input id={`${idp}-a`} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label="Every" htmlFor={`${idp}-c`}>
          <select id={`${idp}-c`} value={cycle} onChange={(e) => setCycle(e.target.value as Cycle)}>
            <option value="weekly">Week</option>
            <option value="monthly">Month</option>
            <option value="yearly">Year</option>
          </select>
        </Field>
        <Field label="Next charge" htmlFor={`${idp}-d`}>
          <input id={`${idp}-d`} type="date" value={nextDate} onChange={(e) => setNextDate(e.target.value)} />
        </Field>
        <Field label="Category" htmlFor={`${idp}-cat`}>
          <CategorySelect id={`${idp}-cat`} value={category} onChange={setCategory} />
        </Field>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        <button className="btn btn-primary" type="submit">
          {initial ? 'Save' : 'Add'}
        </button>
        {onDone && (
          <button className="btn btn-ghost" type="button" onClick={onDone}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

export default function SubscriptionsPage() {
  const money = useMoney();
  const bills = useLiveQuery(() => db.bills.toArray(), []);
  const [editing, setEditing] = useState<number | null>(null);
  const [msg, setMsg] = useState('');
  if (!bills) return null;

  const t = today();
  const active = bills.filter((b) => b.active);
  const sorted = [...bills].sort((a, b) => (nextCharge(a, t) < nextCharge(b, t) ? -1 : 1));
  const perMonth = sum(active.map(monthlyCost));

  async function markPaid(b: Bill) {
    const due = nextCharge(b, t);
    await db.transaction('rw', db.bills, db.expenses, async () => {
      await db.expenses.add({ date: due <= t ? due : t, amount: b.amount, category: b.category, note: b.name, createdAt: new Date().toISOString() });
      await db.bills.update(b.id!, { nextDate: stepBill(due, b.cycle) });
    });
    setMsg(`${b.name}: ${money(b.amount)} added to your daily log.`);
  }

  return (
    <>
      <PageHead title="Subscriptions & bills" sub="Everything that charges you again and again." />
      <div className="stats stats-3">
        <section className="card stat">
          <h2 className="stat-label">Per month</h2>
          <p className="stat-value">{money(perMonth)}</p>
        </section>
        <section className="card stat">
          <h2 className="stat-label">Per year</h2>
          <p className="stat-value">{money(round2(perMonth * 12))}</p>
        </section>
        <section className="card stat">
          <h2 className="stat-label">Active</h2>
          <p className="stat-value">{active.length}</p>
        </section>
      </div>
      <Card title="Your list">
        <p className="ok" role="status" aria-live="polite">
          {msg}
        </p>
        {bills.length === 0 && <Empty>Nothing yet. Add your phone plan, streaming, gym…</Empty>}
        <ul className="list">
          {sorted.map((b) => {
            if (editing === b.id)
              return (
                <li key={b.id} className="editing">
                  <BillForm initial={b} onDone={() => setEditing(null)} />
                </li>
              );
            const due = nextCharge(b, t);
            const inDays = daysBetween(t, due);
            return (
              <li key={b.id} className={`list-row ${b.active ? '' : 'is-off'}`}>
                <span className="ico" aria-hidden="true">
                  {categoryEmoji(b.category)}
                </span>
                <span className="grow">
                  {b.name}
                  <small className="muted block">
                    {b.active ? `${niceDate(due)} · ${inDays === 0 ? 'today' : `in ${inDays} days`}` : 'Paused'} · {money(b.amount)} / {CYCLE_LABEL[b.cycle]}
                  </small>
                </span>
                <span className="row-actions">
                  {b.active && inDays <= 7 && (
                    <button type="button" className="btn btn-soft btn-sm" onClick={() => markPaid(b)}>
                      Paid
                    </button>
                  )}
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => db.bills.update(b.id!, { active: !b.active })}>
                    {b.active ? 'Pause' : 'Resume'}
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(b.id!)}>
                    Edit
                  </button>
                  <DeleteButton onDelete={() => db.bills.delete(b.id!)} />
                </span>
              </li>
            );
          })}
        </ul>
      </Card>
      <Card title="Add a subscription or bill">
        <BillForm />
      </Card>
    </>
  );
}
