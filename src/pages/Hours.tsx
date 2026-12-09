import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type FormEvent } from 'react';
import { Bar as RBar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { db, saveSettings } from '../db';
import { useMoney, useSettings } from '../hooks';
import { Card, DeleteButton, Empty, Field, PageHead } from '../components/ui';
import { addDays, niceDate, today, weekStart } from '../lib/dates';
import { round2, sum } from '../lib/money';

export default function HoursPage() {
  const s = useSettings();
  const money = useMoney();
  const weeks = useLiveQuery(() => db.hours.orderBy('weekStart').reverse().toArray(), []);
  const [week, setWeek] = useState(addDays(weekStart(today()), -7));
  const [worked, setWorked] = useState('');
  const [error, setError] = useState('');
  if (!weeks) return null;

  const missed = (w: number) => Math.max(0, s.hoursTarget - w);
  const totalMissed = sum(weeks.map((w) => missed(w.worked)));
  const totalLost = round2(totalMissed * s.hourlyRate);
  const avg = weeks.length ? round2(sum(weeks.map((w) => w.worked)) / weeks.length) : 0;
  const chart = [...weeks].slice(0, 12).reverse().map((w) => ({ name: niceDate(w.weekStart), Hours: w.worked }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const n = Number(worked.replace(',', '.'));
    if (!worked || Number.isNaN(n) || n < 0 || n > 168) {
      setError('Hours must be a number between 0 and 168.');
      return;
    }
    const ws = weekStart(week);
    if (weeks!.some((w) => w.weekStart === ws)) {
      setError(`The week of ${niceDate(ws)} is already logged. Delete it first to change it.`);
      return;
    }
    setError('');
    await db.hours.add({ weekStart: ws, worked: n });
    setWorked('');
  }

  return (
    <>
      <PageHead title="Work hours" sub={`Goal: ${s.hoursTarget} h a week at ${money(s.hourlyRate)}/h. Missed hours are money left on the table.`} />
      <div className="stats stats-3">
        <section className="card stat">
          <h2 className="stat-label">Average week</h2>
          <p className="stat-value">{avg} h</p>
        </section>
        <section className="card stat">
          <h2 className="stat-label">Hours missed</h2>
          <p className="stat-value">{totalMissed} h</p>
        </section>
        <section className="card stat">
          <h2 className="stat-label">Money left on the table</h2>
          <p className="stat-value neg">{money(totalLost)}</p>
        </section>
      </div>
      <div className="grid-2">
        <Card title="Log a week">
          <form onSubmit={submit} className="form-grid" noValidate>
            <Field label="Any day in the week" htmlFor="h-w" hint={`Week starting ${niceDate(weekStart(week))}`}>
              <input id="h-w" type="date" value={week} onChange={(e) => setWeek(e.target.value)} />
            </Field>
            <Field label="Hours worked" htmlFor="h-h">
              <input id="h-h" inputMode="decimal" value={worked} onChange={(e) => setWorked(e.target.value)} />
            </Field>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <div className="form-actions">
              <button className="btn btn-primary" type="submit">
                Log
              </button>
            </div>
          </form>
          <details className="settings-inline">
            <summary>Change goal or rate</summary>
            <div className="form-row">
              <Field label="Hours per week" htmlFor="h-t">
                <input id="h-t" inputMode="numeric" defaultValue={s.hoursTarget} onBlur={(e) => Number(e.target.value) > 0 && saveSettings({ hoursTarget: Number(e.target.value) })} />
              </Field>
              <Field label="Hourly rate" htmlFor="h-r" hint="Old weeks are recalculated with the new rate.">
                <input id="h-r" inputMode="decimal" defaultValue={s.hourlyRate} onBlur={(e) => Number(e.target.value) >= 0 && saveSettings({ hourlyRate: Number(e.target.value.replace(',', '.')) })} />
              </Field>
            </div>
          </details>
        </Card>
        <Card title="Recent weeks">
          {chart.length ? (
            <div className="chart" role="img" aria-label="Bar chart of hours worked per week">
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={chart} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--grid)" />
                  <XAxis dataKey="name" tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={false} tickLine={false} width={32} />
                  <Tooltip contentStyle={{ background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 12, color: 'var(--fg)' }} cursor={{ fill: 'var(--soft)' }} />
                  <ReferenceLine y={s.hoursTarget} stroke="var(--sage-ink)" strokeDasharray="4 4" />
                  <RBar dataKey="Hours" fill="var(--sage)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <Empty>Log your first week.</Empty>
          )}
        </Card>
      </div>
      {weeks.length > 0 && (
        <Card title="All weeks">
          <ul className="list">
            {weeks.map((w) => (
              <li key={w.id} className="list-row">
                <span className="grow">
                  Week of {niceDate(w.weekStart)}
                  <small className="muted block">{missed(w.worked) === 0 ? 'Full week, well done' : `${missed(w.worked)} h missed · ${money(round2(missed(w.worked) * s.hourlyRate))}`}</small>
                </span>
                <strong>{w.worked} h</strong>
                <DeleteButton onDelete={() => db.hours.delete(w.id!)} />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
