import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { db } from '../db';
import { useAll, useMoney, useSettings } from '../hooks';
import { Bar, Card, Empty, PageHead } from '../components/ui';
import { categoryEmoji, categoryLabel } from '../lib/categories';
import { daysBetween, niceDate, today } from '../lib/dates';
import { balance, billsDueBefore, byCategory, currentIncome, dailyPace, predictNextPayday } from '../lib/money';

export default function Overview() {
  const s = useSettings();
  const money = useMoney();
  const { ready, expenses, incomes, loans, bills } = useAll();
  const goals = useLiveQuery(() => db.goals.toArray(), []) ?? [];
  if (!ready) return null;

  const t = today();
  const bal = balance(s.startingBalance, s.startingDate, expenses, incomes, loans);
  const cur = currentIncome(incomes, expenses, loans, t);
  const next = predictNextPayday(incomes, s.incomePattern, s.incomeEveryDays);
  const setAside = cur.income && s.monthlyBudget > 0 ? Math.max(0, cur.income.amount - s.monthlyBudget) : 0;
  const due = next ? billsDueBefore(bills, t, next.date) : 0;
  const pace = next ? dailyPace(cur.left, due, t, next.date, setAside) : null;
  const cats = cur.start ? byCategory(expenses.filter((e) => e.date >= cur.start! && e.date <= t)) : [];
  const recent = [...expenses].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 5);
  const daysToPay = next ? daysBetween(t, next.date) : null;
  const usedPct = cur.income ? Math.round(((cur.spent + cur.lent) / cur.income.amount) * 100) : 0;

  return (
    <>
      <PageHead title="Overview" sub={new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })} />

      <div className="stats">
        <section className="card stat stat-hero">
          <h2 className="stat-label">Balance</h2>
          <p className="stat-value">{money(bal)}</p>
          <p className="muted small">Starting balance + income − spending − money lent out</p>
        </section>

        <section className="card stat">
          <h2 className="stat-label">Left from this income</h2>
          {cur.income ? (
            <>
              <p className={`stat-value ${cur.left < 0 ? 'neg' : ''}`}>{money(cur.left)}</p>
              <Bar value={cur.spent + cur.lent} max={cur.income.amount} tone={usedPct > 90 ? 'bad' : usedPct > 70 ? 'warn' : 'ok'} label="Share of this income used" />
              <p className="muted small">
                {usedPct}% of {money(cur.income.amount)} used since {niceDate(cur.start!)} · spent {money(cur.spent)}
                {cur.lent > 0 && <> · lent {money(cur.lent)}</>}
              </p>
            </>
          ) : (
            <Empty>
              <Link to="/income">Record your last payment</Link> to see what's left of it.
            </Empty>
          )}
        </section>

        <section className="card stat">
          <h2 className="stat-label">You can spend per day</h2>
          {pace && cur.income ? (
            <>
              <p className="stat-value accent">{money(pace.perDay)}</p>
              <p className="muted small">
                for {pace.daysLeft} day{pace.daysLeft === 1 ? '' : 's'}, after {money(due)} of bills
                {setAside > 0 && <> and {money(setAside)} set aside to save</>}
              </p>
            </>
          ) : (
            <Empty>Shows up once a payment is recorded.</Empty>
          )}
        </section>

        <section className="card stat">
          <h2 className="stat-label">Next payday</h2>
          {next ? (
            <>
              <p className="stat-value">{niceDate(next.date)}</p>
              <p className="muted small">
                {daysToPay! > 0 ? `in ${daysToPay} days` : daysToPay === 0 ? 'today' : `expected ${-daysToPay!} days ago, record it when it arrives`}
                {next.plusMinusDays > 0 && ` · ±${next.plusMinusDays} days`}
              </p>
            </>
          ) : (
            <Empty>Predicted after your first payment.</Empty>
          )}
        </section>
      </div>

      <div className="grid-2">
        <Card title="Spending since payday" action={<Link className="btn btn-ghost btn-sm" to="/log">Add</Link>}>
          {cats.length ? (
            <ul className="cat-bars">
              {cats.map((c) => (
                <li key={c.category}>
                  <div className="row-between">
                    <span>
                      <span aria-hidden="true">{categoryEmoji(c.category)}</span> {categoryLabel(c.category)}
                    </span>
                    <strong>{money(c.amount)}</strong>
                  </div>
                  <Bar value={c.amount} max={cats[0].amount} label={`${categoryLabel(c.category)} spending`} />
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No spending recorded since your last payment.</Empty>
          )}
        </Card>

        <div className="stack">
          <Card title="Latest spending">
            {recent.length ? (
              <ul className="list">
                {recent.map((e) => (
                  <li key={e.id} className="list-row">
                    <span className="ico" aria-hidden="true">
                      {categoryEmoji(e.category)}
                    </span>
                    <span className="grow">
                      {e.note || categoryLabel(e.category)}
                      <small className="muted block">{niceDate(e.date)}</small>
                    </span>
                    <strong>−{money(e.amount)}</strong>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>Nothing yet.</Empty>
            )}
          </Card>
          {goals.length > 0 && (
            <Card title="Goals" action={<Link className="btn btn-ghost btn-sm" to="/goals">All</Link>}>
              <ul className="list">
                {goals.slice(0, 3).map((g) => (
                  <li key={g.id}>
                    <div className="row-between">
                      <span>{g.name}</span>
                      <span className="muted small">
                        {money(g.saved)} / {money(g.target)}
                      </span>
                    </div>
                    <Bar value={g.saved} max={g.target} label={`${g.name} progress`} />
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
