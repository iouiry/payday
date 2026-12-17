import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type FormEvent } from 'react';
import { db } from '../db';
import { confirmSubmit } from '../lib/confirm';
import { useMoney } from '../hooks';
import type { Goal } from '../types';
import { Amount, Bar, Card, DeleteButton, Empty, Field, PageHead, parseAmount } from '../components/ui';
import { daysBetween, niceDate, today } from '../lib/dates';
import { round2 } from '../lib/money';
import { coinBurst } from '../lib/celebrate';

function GoalCard({ g }: { g: Goal }) {
  const money = useMoney();
  const [add, setAdd] = useState('');
  const [err, setErr] = useState('');
  const left = Math.max(0, round2(g.target - g.saved));
  const days = g.targetDate ? daysBetween(today(), g.targetDate) : null;
  const perMonth = days && days > 0 ? round2(left / (days / 30.44)) : null;

  function change(sign: 1 | -1, button: HTMLElement) {
    const n = parseAmount(add);
    if (Number.isNaN(n) || n <= 0) {
      setErr('Type an amount first.');
      return;
    }
    setErr('');
    const next = Math.max(0, round2(g.saved + sign * n));
    db.goals.update(g.id!, { saved: next });
    if (sign === 1 && g.saved < g.target && next >= g.target) coinBurst(button);
    setAdd('');
  }

  return (
    <section className="card goal">
      <div className="row-between">
        <h2>{g.name}</h2>
        <DeleteButton title={`Delete “${g.name}”?`} message="The goal and its progress go. This can't be undone." onDelete={() => db.goals.delete(g.id!)} />
      </div>
      <p className="value">
        <Amount value={g.saved} /> <span className="of">/ {money(g.target)}</span>
      </p>
      <Bar value={g.saved} max={g.target} label={`${g.name} progress`} />
      <p className="muted small">
        {left === 0
          ? 'Reached! Well done.'
          : `${money(left)} to go${g.targetDate ? ` by ${niceDate(g.targetDate)}` : ''}${perMonth ? ` · about ${money(perMonth)} a month` : ''}${days !== null && days <= 0 ? ' · the date has passed' : ''}`}
      </p>
      <div className="inline-add">
        <input className="input-sm" inputMode="decimal" aria-label={`Amount for ${g.name}`} placeholder="Amount" value={add} onChange={(e) => setAdd(e.target.value)} />
        <button type="button" className="btn btn-soft btn-sm" onClick={(e) => change(1, e.currentTarget)}>
          Add
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={(e) => change(-1, e.currentTarget)}>
          Take out
        </button>
      </div>
      {err && (
        <p className="error small" role="alert">
          {err}
        </p>
      )}
    </section>
  );
}

export default function GoalsPage() {
  const goals = useLiveQuery(() => db.goals.toArray(), []);
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [date, setDate] = useState('');
  const [error, setError] = useState('');
  if (!goals) return null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const t = parseAmount(target);
    if (!name.trim() || Number.isNaN(t) || t <= 0) {
      setError('Give the goal a name and a target amount.');
      return;
    }
    setError('');
    await db.goals.add({ name: name.trim(), target: t, saved: 0, targetDate: date });
    confirmSubmit(form);
    setName('');
    setTarget('');
    setDate('');
  }

  return (
    <>
      <PageHead title="Goals" sub="Money you're putting aside. Add to a goal on the day you move the money into savings." />
      {goals.length === 0 && <Empty>No goals yet. A small emergency fund is a good first one.</Empty>}
      <div className="grid-cards">
        {goals.map((g) => (
          <GoalCard key={g.id} g={g} />
        ))}
      </div>
      <Card title="New goal" icon="plus">
        <form onSubmit={submit} className="form-row" noValidate>
          <Field label="Name" htmlFor="g-name">
            <input id="g-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="e.g. Emergency fund" />
          </Field>
          <Field label="Target" htmlFor="g-target">
            <input id="g-target" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} />
          </Field>
          <Field label="By (optional)" htmlFor="g-date">
            <input id="g-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <div className="form-actions">
            <button className="btn btn-primary btn-plus" type="submit">
              Add goal
            </button>
          </div>
        </form>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </Card>
    </>
  );
}
