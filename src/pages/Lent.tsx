import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type FormEvent } from 'react';
import { db } from '../db';
import { confirmSubmit } from '../lib/confirm';
import { useMoney } from '../hooks';
import type { Loan } from '../types';
import { Amount, Bar, Card, DeleteButton, Empty, Field, PageHead, parseAmount, Stat } from '../components/ui';
import { niceDate, today } from '../lib/dates';
import { round2, sum } from '../lib/money';

function Repay({ loan }: { loan: Loan }) {
  const [v, setV] = useState('');
  const [err, setErr] = useState('');
  const open = round2(loan.amount - loan.repaid);
  return (
    <div className="inline-add">
      <input className="input-sm" inputMode="decimal" aria-label={`Amount ${loan.person} paid back`} placeholder="Paid back" value={v} onChange={(e) => setV(e.target.value)} />
      <button
        type="button"
        className="btn btn-soft btn-sm"
        onClick={() => {
          const n = parseAmount(v);
          if (Number.isNaN(n) || n <= 0) return setErr('Type an amount.');
          if (n > open) return setErr(`Only ${open} is still open.`);
          setErr('');
          db.loans.update(loan.id!, { repaid: round2(loan.repaid + n) });
          setV('');
        }}
      >
        Record
      </button>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => db.loans.update(loan.id!, { repaid: loan.amount })}>
        All paid
      </button>
      {err && (
        <span className="error small" role="alert">
          {err}
        </span>
      )}
    </div>
  );
}

export default function LentPage() {
  const money = useMoney();
  const loans = useLiveQuery(() => db.loans.orderBy('date').reverse().toArray(), []);
  const [person, setPerson] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today());
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [showPaid, setShowPaid] = useState(false);
  if (!loans) return null;

  const open = loans.filter((l) => l.repaid < l.amount);
  const paid = loans.filter((l) => l.repaid >= l.amount);
  const owed = sum(open.map((l) => l.amount - l.repaid));
  const people = new Map<string, number>();
  for (const l of open) people.set(l.person, round2((people.get(l.person) ?? 0) + l.amount - l.repaid));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const a = parseAmount(amount);
    if (!person.trim() || Number.isNaN(a) || a <= 0) {
      setError('Who, and how much?');
      return;
    }
    setError('');
    await db.loans.add({ person: person.trim(), amount: a, repaid: 0, date, note: note.trim() });
    confirmSubmit(form);
    setPerson('');
    setAmount('');
    setNote('');
  }

  const row = (l: Loan) => (
    <li key={l.id} className="loan">
      <div className="row-between">
        <span>
          <strong>{l.person}</strong> <span className="muted small">· {niceDate(l.date)}{l.note && ` · ${l.note}`}</span>
        </span>
        <span>
          {money(l.repaid)} / {money(l.amount)}
        </span>
      </div>
      <Bar value={l.repaid} max={l.amount} label={`${l.person} paid back`} />
      <div className="row-between">
        {l.repaid < l.amount ? <Repay loan={l} /> : <span className="ok small">Paid back</span>}
        <DeleteButton title={`Delete the loan to ${l.person}?`} message="It goes from this list, with what was paid back. This can't be undone." onDelete={() => db.loans.delete(l.id!)} />
      </div>
    </li>
  );

  return (
    <>
      <PageHead title="Money lent" sub="Money you lent is not spending: it should come back. It still leaves your pocket, so it counts against what's left of your income." />
      <div className="stats stats-3">
        <Stat icon="lent" label="Still owed to you">
          <p className="value accent"><Amount value={owed} /></p>
        </Stat>
        <Stat icon="lent" label="People">
          <p className="value">{people.size}</p>
          <p className="muted small">{[...people.entries()].map(([p, a]) => `${p}: ${money(a)}`).join(' · ')}</p>
        </Stat>
        <Stat icon="lent" label="Paid back so far">
          <p className="value"><Amount value={sum(loans.map((l) => l.repaid))} /></p>
        </Stat>
      </div>
      <Card title="Lent something?" icon="plus">
        <form onSubmit={submit} className="form-row" noValidate>
          <Field label="To whom" htmlFor="l-p">
            <input id="l-p" value={person} maxLength={40} onChange={(e) => setPerson(e.target.value)} />
          </Field>
          <Field label="Amount" htmlFor="l-a">
            <input id="l-a" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <Field label="Date" htmlFor="l-d">
            <input id="l-d" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Note" htmlFor="l-n">
            <input id="l-n" value={note} maxLength={80} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <div className="form-actions">
            <button className="btn btn-primary btn-plus" type="submit">
              Add
            </button>
          </div>
        </form>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </Card>
      <Card icon="lent" title={`Open (${open.length})`}>{open.length ? <ul className="list">{open.map(row)}</ul> : <Empty>Nobody owes you anything right now.</Empty>}</Card>
      {paid.length > 0 && (
        <Card icon="lent" title={`Paid back (${paid.length})`}
          action={
            <button type="button" className="btn btn-ghost btn-sm" aria-expanded={showPaid} onClick={() => setShowPaid(!showPaid)}>
              {showPaid ? 'Hide' : 'Show'}
            </button>
          }
        >
          {showPaid && <ul className="list">{paid.map(row)}</ul>}
        </Card>
      )}
    </>
  );
}
