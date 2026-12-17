import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState, type FormEvent } from 'react';
import { db } from '../db';
import { confirmSubmit } from '../lib/confirm';
import { useMoney, useSettings } from '../hooks';
import { Card, DeleteButton, Empty, Field, PageHead, parseAmount } from '../components/ui';
import { daysBetween, niceDate, today } from '../lib/dates';
import { predictNextPayday, round2 } from '../lib/money';
import { coinBurst } from '../lib/celebrate';

export default function IncomePage() {
  const s = useSettings();
  const money = useMoney();
  const rows = useLiveQuery(() => db.incomes.orderBy('date').reverse().toArray(), []);
  const [amount, setAmount] = useState(s.typicalIncome ? String(s.typicalIncome) : '');
  const [date, setDate] = useState(today());
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const submitRef = useRef<HTMLButtonElement>(null);
  if (!rows) return null;

  const next = predictNextPayday(rows, s.incomePattern, s.incomeEveryDays);
  const sorted = [...rows].reverse();
  const avg = rows.length ? round2(rows.reduce((a, r) => a + r.amount, 0) / rows.length) : 0;

  async function submit(e: FormEvent) {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const a = parseAmount(amount);
    if (Number.isNaN(a) || a <= 0) {
      setError('Type the amount as a number, like 1800.');
      return;
    }
    setError('');
    await db.incomes.add({ amount: a, date, note: note.trim() });
    confirmSubmit(form);
    setSaved(`Recorded ${money(a)} on ${niceDate(date)}.`);
    setNote('');
    coinBurst(submitRef.current);
  }

  return (
    <>
      <PageHead title="Paydays" sub="Record each payment the day it arrives. From that day, spending counts against it." />
      <div className="grid-2">
        <Card title="Record a payment" icon="income" className="card-accent">
          <form onSubmit={submit} className="form-grid" noValidate>
            <Field label="Amount" htmlFor="i-amt">
              <input id="i-amt" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </Field>
            <Field label="Date it arrived" htmlFor="i-date">
              <input id="i-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
            <Field label="Note (optional)" htmlFor="i-note">
              <input id="i-note" value={note} maxLength={80} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Salary, side job" />
            </Field>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <div className="form-actions">
              <button ref={submitRef} className="btn btn-primary btn-plus" type="submit">
                Record payment
              </button>
              <span className="ok" role="status" aria-live="polite">
                {saved && <span key={saved} className="ok-pop">{saved}</span>}
              </span>
            </div>
          </form>
        </Card>
        <Card title="Next payday" icon="calendar">
          {next ? (
            <>
              <p className="value">{niceDate(next.date)}</p>
              <p className="muted">
                {next.basis === 'average-gap'
                  ? `Your payments came on average every ${next.averageGapDays} days (from ${next.points} payments). Could be ±${next.plusMinusDays} ${next.plusMinusDays === 1 ? 'day' : 'days'}.`
                  : s.incomePattern === 'fixed'
                    ? 'Based on your usual schedule.'
                    : `Rough guess from your usual interval (±${next.plusMinusDays} ${next.plusMinusDays === 1 ? 'day' : 'days'}). It gets better with each payment you record.`}
              </p>
              {daysBetween(today(), next.date) < 0 && <p className="warn">The predicted date has passed. Record the payment when it arrives.</p>}
              <dl className="mini-stats">
                <div>
                  <dt>Payments</dt>
                  <dd>{rows.length}</dd>
                </div>
                <div>
                  <dt>Average</dt>
                  <dd>{money(avg)}</dd>
                </div>
              </dl>
            </>
          ) : (
            <Empty>Record a payment and Payday will predict the next one.</Empty>
          )}
        </Card>
      </div>
      <Card title="Payments received" icon="activity">
        {rows.length === 0 ? (
          <Empty>No payments yet.</Empty>
        ) : (
          <ul className="list">
            {rows.map((r) => {
              const i = sorted.findIndex((x) => x.id === r.id);
              const gap = i > 0 ? daysBetween(sorted[i - 1].date, r.date) : null;
              return (
                <li key={r.id} className="list-row">
                  <span className="ico ico-in" aria-hidden="true">
                    ↑
                  </span>
                  <span className="grow">
                    {niceDate(r.date)} {r.note && <span className="muted">· {r.note}</span>}
                    {gap !== null && <small className="muted block">{gap} days after the one before</small>}
                  </span>
                  <strong className="pos">+{money(r.amount)}</strong>
                  <DeleteButton title={`Delete the ${money(r.amount)} payment?`} message={`The payment from ${niceDate(r.date)} goes, and Payday's guess of your next payday changes. This can't be undone.`} onDelete={() => db.incomes.delete(r.id!)} />
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
