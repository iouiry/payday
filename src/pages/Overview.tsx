import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { db } from '../db';
import { CategoryIcon } from '../components/Icon';
import { useAll, useMoney, useSettings } from '../hooks';
import type { CSSProperties } from 'react';
import { Amount, Bar, Card, Empty, PageHead, Stat } from '../components/ui';
import { categoryLabel } from '../lib/categories';
import { daysBetween, niceDate, today } from '../lib/dates';
import { balance, billsDueBefore, byCategory, currentIncome, dailyPace, nextCharge, predictNextPayday, round2 } from '../lib/money';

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
  const setAside = cur.income && s.monthlyBudget > 0 ? Math.max(0, round2(cur.income.amount - s.monthlyBudget)) : 0;
  const due = next ? billsDueBefore(bills, t, next.date) : 0;
  const pace = next ? dailyPace(cur.left, due, t, next.date, setAside) : null;
  const cats = cur.start ? byCategory(expenses.filter((e) => e.date >= cur.start! && e.date <= t)) : [];
  const daysToPay = next ? daysBetween(t, next.date) : null;
  const top = goals[0];
  // Horizon: from the last payday to the next, filled up to today.
  const spanDays = cur.start && next ? Math.max(1, daysBetween(cur.start, next.date)) : 0;
  const passed = cur.start && spanDays ? Math.min(spanDays, Math.max(0, daysBetween(cur.start, t))) : 0;
  const share = spanDays ? passed / spanDays : 0;
  const nextBill = bills
    .filter((b) => b.active)
    .map((b) => ({ b, date: nextCharge(b, t) }))
    .sort((a, b) => (a.date < b.date ? -1 : 1))[0];

  // Latest activity: spending and payments mixed, newest first.
  const activity = [
    ...expenses.map((e) => ({ key: `e${e.id}`, date: e.date, label: e.note || categoryLabel(e.category), sub: categoryLabel(e.category), amount: -e.amount, cat: e.category })),
    ...incomes.map((i) => ({ key: `i${i.id}`, date: i.date, label: i.note || 'Payment received', sub: 'Income', amount: i.amount, cat: '' })),
  ]
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .slice(0, 6);

  return (
    <>
      <PageHead
        title="Overview"
        sub={
          cur.income ? (
            <>
              You have {money(bal)} in total. From your last payment of {money(cur.income.amount)} you've spent or lent {money(round2(cur.spent + cur.lent))}.
            </>
          ) : (
            <>
              You have {money(bal)} in total. <Link to="/paydays">Record your last payment</Link> to see what's left of it.
            </>
          )
        }
      />

      {pace && cur.start && next && (
        <section className="horizon" aria-label="Until your next payday">
          <p className="hz-figure">
            <span className="hz-num">
              {money(pace.perDay)}
            </span>
            <span className="hz-unit">a day</span>
          </p>
          <p className="hz-sub">
            Safe to spend each day for the next {pace.daysLeft} day{pace.daysLeft === 1 ? '' : 's'}, after {money(due)} of bills
            {setAside > 0 && <> and {money(setAside)} set aside</>}.
          </p>
          <div
            className="hz-track"
            role="img"
            aria-label={`Day ${passed} of ${spanDays} between paydays`}
            style={{ '--p': share, '--days': spanDays } as CSSProperties}
          >
            <div className="hz-fill" />
            <div className="hz-ticks" />
            <div className="hz-rail">
              <span className="hz-today" />
            </div>
          </div>
          <div className="hz-ends">
            <span>Paid {niceDate(cur.start)}</span>
            <span>
              <b>{daysToPay! > 0 ? `${daysToPay} day${daysToPay === 1 ? '' : 's'} to payday` : daysToPay === 0 ? 'Payday today' : 'Payday is late'}</b>
            </span>
            <span>{niceDate(next.date)}</span>
          </div>
        </section>
      )}

      <div className="row row-wide">
        <Stat icon="wallet" label="Total balance" size="lg">
          <p className="value value-lg">
            <Amount value={bal} />
          </p>
          <p className="note">Starting balance + income − spending − money lent out</p>
        </Stat>
        {top ? (
          <Stat icon="home" label={`${top.name} · top goal`} className="hero">
            <p className="value">
              <Amount value={top.saved} /> <span className="of">/ {money(top.target)}</span>
            </p>
            <Bar value={top.saved} max={top.target} label={`${top.name} progress`} />
            <p className="note">
              {top.saved >= top.target ? 'Reached. Well done!' : `${money(round2(top.target - top.saved))} to go`}
              {top.targetDate && top.saved < top.target && ` by ${niceDate(top.targetDate)}`}
            </p>
          </Stat>
        ) : (
          <Stat icon="home" label="Top goal" className="hero">
            <p className="note">
              <Link to="/goals">Add a goal</Link>, like an emergency fund. It shows up here.
            </p>
          </Stat>
        )}
      </div>

      <div className="row row-split">
        <Stat icon="bin" label="Left from this income">
          {cur.income ? (
            <>
              <p className={`value ${cur.left < 0 ? 'neg' : ''}`}>
                <Amount value={cur.left} />
              </p>
              <p className="note">
                {money(cur.income.amount)} received {niceDate(cur.start!)} · spent {money(cur.spent)}
                {cur.lent > 0 && <> · lent {money(cur.lent)}</>}
              </p>
              {cats.length > 0 && (
                <ul className="cat-bars">
                  {cats.slice(0, 5).map((c) => (
                    <li key={c.category}>
                      <div className="row-between small">
                        <span>
                          <CategoryIcon id={c.category} /> {categoryLabel(c.category)}
                        </span>
                        <strong>{money(c.amount)}</strong>
                      </div>
                      <Bar value={c.amount} max={cats[0].amount} label={`${categoryLabel(c.category)} spending`} />
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <Empty>
              <Link to="/paydays">Record your last payment</Link> to see what's left of it and your daily pace.
            </Empty>
          )}
        </Stat>
        <div className="stack">
{!(pace && cur.start && next) && (
          <Stat icon="income" label="Next payday">
            {next ? (
              <>
                <p className="value">{niceDate(next.date)}</p>
                <p className="note">
                  {daysToPay! > 0 ? `in ${daysToPay} days` : daysToPay === 0 ? 'today' : `expected ${-daysToPay!} days ago. Record it when it arrives`}
                  {next.plusMinusDays > 0 && ` · ±${next.plusMinusDays} ${next.plusMinusDays === 1 ? 'day' : 'days'}`}
                </p>
              </>
            ) : (
              <Empty>Predicted after your first payment.</Empty>
            )}
          </Stat>
          )}
          <Stat icon="calendar" label="Next subscription charge">
            {nextBill ? (
              <>
                <p className="value">
                  <Amount value={nextBill.b.amount} />
                </p>
                <p className="note">
                  {nextBill.b.name} · {niceDate(nextBill.date)}
                </p>
              </>
            ) : (
              <Empty>
                <Link to="/subscriptions">Add your bills</Link> to see the next one.
              </Empty>
            )}
          </Stat>
        </div>
      </div>

      <Card title="Latest activity" icon="activity" action={<Link className="btn btn-soft btn-sm" to="/log">Add an expense</Link>}>
        {activity.length ? (
          <ul className="list">
            {activity.map((a) => (
              <li key={a.key} className="list-row">
                <span className={`ico ${a.amount > 0 ? 'ico-in' : ''}`} aria-hidden="true">
                  {a.amount > 0 ? '↓' : <CategoryIcon id={a.cat} />}
                </span>
                <span className="grow">
                  {a.label}
                  <small className="muted block">
                    {a.sub} · {niceDate(a.date)}
                  </small>
                </span>
                <strong className={a.amount > 0 ? 'pos' : ''}>{a.amount > 0 ? `+${money(a.amount)}` : `−${money(-a.amount)}`}</strong>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>Nothing yet.</Empty>
        )}
      </Card>
    </>
  );
}
