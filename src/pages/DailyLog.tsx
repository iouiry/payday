import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState, type FormEvent } from 'react';
import { db } from '../db';
import { confirmSubmit } from '../lib/confirm';
import { CategoryIcon } from '../components/Icon';
import { Rolling } from '../components/Rolling';
import { useMoney } from '../hooks';
import type { Expense } from '../types';
import { CategorySelect, Card, DeleteButton, Empty, Field, PageHead, parseAmount } from '../components/ui';
import { categoryLabel } from '../lib/categories';
import { niceDate, today } from '../lib/dates';
import { sum } from '../lib/money';

function ExpenseForm({ initial, onDone, submitLabel }: { initial?: Expense; onDone?: () => void; submitLabel: string }) {
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '');
  const [note, setNote] = useState(initial?.note ?? '');
  const [category, setCategory] = useState(initial?.category ?? 'groceries');
  const [date, setDate] = useState(initial?.date ?? today());
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const amountRef = useRef<HTMLInputElement>(null);
  const money = useMoney();
  const idp = initial ? `e${initial.id}` : 'new';

  // Quick picks: the 6 most-used "note + category" pairs.
  const picks = useLiveQuery(async () => {
    if (initial) return [];
    const all = await db.expenses.orderBy('date').reverse().limit(300).toArray();
    const count = new Map<string, { note: string; category: string; amount: number; n: number }>();
    for (const e of all) {
      if (!e.note) continue;
      const k = `${e.category}|${e.note.toLowerCase()}`;
      const c = count.get(k);
      if (c) c.n++;
      else count.set(k, { note: e.note, category: e.category, amount: e.amount, n: 1 });
    }
    return [...count.values()].sort((a, b) => b.n - a.n).slice(0, 6);
  }, [initial]);

  const live = parseAmount(amount);
  const liveLabel = !initial && !Number.isNaN(live) && live > 0 ? money(live) : '';

  async function submit(e: FormEvent) {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const a = parseAmount(amount);
    if (Number.isNaN(a) || a <= 0) {
      setError('Type the amount as a number, like 12 or 12.50.');
      return;
    }
    if (!date) {
      setError('Pick a date.');
      return;
    }
    setError('');
    if (initial?.id) {
      await db.expenses.update(initial.id, { amount: a, note: note.trim(), category, date });
    } else {
      await db.expenses.add({ amount: a, note: note.trim(), category, date, createdAt: new Date().toISOString() });
      setSaved(`Added ${money(a)} · ${categoryLabel(category)}`);
      confirmSubmit(form);
      setAmount('');
      setNote('');
      amountRef.current?.focus();
    }
    onDone?.();
  }

  return (
    <form onSubmit={submit} className="entry-form" noValidate>
      {picks && picks.length > 0 && (
        <div className="picks" aria-label="Quick picks">
          {picks.map((p) => (
            <button
              type="button"
              key={p.category + p.note}
              className="chip"
              onClick={() => {
                setNote(p.note);
                setCategory(p.category);
                if (!amount) setAmount(String(p.amount));
                amountRef.current?.focus();
              }}
            >
              <CategoryIcon id={p.category} /> {p.note}
            </button>
          ))}
        </div>
      )}
      <div className="form-row">
        <Field label="Amount" htmlFor={`${idp}-amt`}>
          <input ref={amountRef} id={`${idp}-amt`} inputMode="decimal" autoComplete="off" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" required />
        </Field>
        <Field label="What for" htmlFor={`${idp}-note`}>
          <input id={`${idp}-note`} value={note} maxLength={80} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Bread" />
        </Field>
        <Field label="Category" htmlFor={`${idp}-cat`}>
          <CategorySelect id={`${idp}-cat`} value={category} onChange={setCategory} />
        </Field>
        <Field label="Date" htmlFor={`${idp}-date`}>
          <input id={`${idp}-date`} type="date" value={date} max="2100-12-31" onChange={(e) => setDate(e.target.value)} />
        </Field>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        <button type="submit" className={`btn btn-primary ${initial ? "" : "btn-plus"}`}>
          {submitLabel}
          {liveLabel && ' '}
          {liveLabel && (
            <span className="btn-amount">
              <Rolling text={liveLabel} />
            </span>
          )}
        </button>
        {onDone && initial && (
          <button type="button" className="btn btn-ghost" onClick={onDone}>
            Cancel
          </button>
        )}
      </div>
      <p className="ok" role="status" aria-live="polite">
        {saved && <span key={saved + amount} className="ok-pop">{saved}</span>}
      </p>
    </form>
  );
}

export default function DailyLog() {
  const [limit, setLimit] = useState(60);
  const [editing, setEditing] = useState<number | null>(null);
  const money = useMoney();
  const rows = useLiveQuery(() => db.expenses.orderBy('date').reverse().toArray(), []);
  if (!rows) return null;

  const shown = rows.slice(0, limit);
  const days = new Map<string, Expense[]>();
  for (const e of shown) days.set(e.date, [...(days.get(e.date) ?? []), e]);

  return (
    <>
      <PageHead title="Daily log" sub="Add every expense, however small. It takes five seconds." />
      <Card title="Add an expense" icon="log" className="card-accent">
        <ExpenseForm submitLabel="Add" />
      </Card>
      <Card icon="log" title={`All spending (${rows.length})`}>
        {rows.length === 0 && <Empty>Your expenses will show up here.</Empty>}
        {[...days.entries()].map(([date, list]) => (
          <div key={date} className="day">
            <h3 className="day-head">
              <span>{niceDate(date)}</span>
              <span className="muted">{money(sum(list.map((e) => e.amount)))}</span>
            </h3>
            <ul className="list">
              {list.map((e) =>
                editing === e.id ? (
                  <li key={e.id} className="editing">
                    <ExpenseForm initial={e} submitLabel="Save" onDone={() => setEditing(null)} />
                  </li>
                ) : (
                  <li key={e.id} className={`list-row${isFresh(e.createdAt) ? ' just-added' : ''}`}>
                    <span className="ico" aria-hidden="true">
                      <CategoryIcon id={e.category} />
                    </span>
                    <span className="grow">
                      {e.note || categoryLabel(e.category)}
                      <small className="muted block">{categoryLabel(e.category)}</small>
                    </span>
                    <strong>{money(e.amount)}</strong>
                    <span className="row-actions">
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(e.id!)}>
                        Edit
                      </button>
                      <DeleteButton title={`Delete “${e.note || categoryLabel(e.category)}”?`} message={`${money(e.amount)} comes off your log. This can't be undone.`} onDelete={() => db.expenses.delete(e.id!)} />
                    </span>
                  </li>
                ),
              )}
            </ul>
          </div>
        ))}
        {rows.length > limit && (
          <button type="button" className="btn btn-ghost wide" onClick={() => setLimit(limit + 60)}>
            Show older
          </button>
        )}
      </Card>
    </>
  );
}

/** Added in the last few seconds: the row glows once when it lands in the list. */
function isFresh(createdAt?: string) {
  return !!createdAt && Date.now() - Date.parse(createdAt) < 4000;
}
