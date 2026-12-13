import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { db } from '../db';
import { CategoryIcon, Icon } from '../components/Icon';
import { useAll, useMoney, useSettings } from '../hooks';
import { Bar, Card, Empty, PageHead } from '../components/ui';
import { Rolling } from '../components/Rolling';

// The digits roll in only on the first Overview of a visit, not on every return.
let rolledThisVisit = false;
import { categoryLabel } from '../lib/categories';
import { daysBetween, niceDate, today } from '../lib/dates';
import { balance, billsDueBefore, byCategory, currentIncome, dailyPace, nextCharge, predictNextPayday, round2 } from '../lib/money';

/** One key number: outlined icon square, label, figure, and a small grey pill. */
function Kpi({ icon, label, value, pill, tone }: { icon: string; label: string; value: ReactNode; pill?: ReactNode; tone?: 'neg' }) {
  return (
    <section className="card kpi">
      <div className="kpi-head">
        <span className="kpi-ico">
          <Icon name={icon} />
        </span>
        <h2 className="kpi-label">{label}</h2>
      </div>
      <p className={`kpi-value ${tone ?? ''}`}>
        {value}
        {pill && <span className="pill">{pill}</span>}
      </p>
    </section>
  );
}

export default function Overview() {
  const s = useSettings();
  const money = useMoney();
  const { ready, expenses, incomes, loans, bills } = useAll();
  const goals = useLiveQuery(() => db.goals.toArray(), []) ?? [];
  const [intro] = useState(() => !rolledThisVisit);
  useEffect(() => {
    if (ready) rolledThisVisit = true;
  }, [ready]);
  if (!ready) return null;
  const roll = (text: string) => <Rolling text={text} intro={intro} />;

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
  const topPct = top && top.target > 0 ? Math.min(100, Math.round((top.saved / top.target) * 100)) : 0;
  const spanDays = cur.start && next ? Math.max(1, daysBetween(cur.start, next.date)) : 0;
  const passed = cur.start && spanDays ? Math.min(spanDays, Math.max(0, daysBetween(cur.start, t))) : 0;
  const share = spanDays ? passed / spanDays : 0;
  const nextBill = bills
    .filter((b) => b.active)
    .map((b) => ({ b, date: nextCharge(b, t) }))
    .sort((a, b) => (a.date < b.date ? -1 : 1))[0];

  // Latest activity: spending and payments mixed, newest first.
  const activity = [
    ...expenses.map((e) => ({ key: `e${e.id}`, date: e.date, label: e.note || categoryLabel(e.category), chip: categoryLabel(e.category), amount: -e.amount, cat: e.category })),
    ...incomes.map((i) => ({ key: `i${i.id}`, date: i.date, label: i.note || 'Payment received', chip: 'Income', amount: i.amount, cat: '' })),
  ]
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .slice(0, 6);

  const payLabel = daysToPay === null ? '' : daysToPay > 0 ? `${daysToPay} day${daysToPay === 1 ? '' : 's'} to payday` : daysToPay === 0 ? 'Payday today' : 'Payday is late';

  return (
    <>
      <PageHead
        title="Overview"
        sub={
          cur.income ? (
            <>From your last payment of {money(cur.income.amount)} you've spent or lent {money(round2(cur.spent + cur.lent))}.</>
          ) : (
            <>
              <Link to="/paydays">Record your last payment</Link> to see what's left of it.
            </>
          )
        }
      />

      <div className="kpis">
        <Kpi icon="wallet" label="Total balance" value={roll(money(bal))} />
        <Kpi
          icon="bin"
          label="Left from this income"
          value={cur.income ? roll(money(cur.left)) : '—'}
          tone={cur.left < 0 ? 'neg' : undefined}
          pill={cur.income ? `of ${money(cur.income.amount)}` : undefined}
        />
        <Kpi icon="income" label="Safe to spend a day" value={pace ? roll(money(pace.perDay)) : '—'} pill={pace ? `${pace.daysLeft} days` : undefined} />
        <Kpi icon="goals" label={top ? top.name : 'Top goal'} value={top ? roll(money(top.saved)) : '—'} pill={top ? `${topPct}%` : undefined} />
      </div>

      <div className="row row-wide">
        <Card title="Until your next payday" icon="calendar">
          {pace && cur.start && next ? (
            <div className="horizon">
              <p className="hz-sub">
                Spend up to <b>{money(pace.perDay)}</b> a day. That already keeps {money(due)} for bills
                {setAside > 0 && <> and sets {money(setAside)} aside</>}.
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
                <b>{payLabel}</b>
                <span>{niceDate(next.date)}</span>
              </div>
            </div>
          ) : (
            <Empty>
              <Link to="/paydays">Record a payment</Link> and Payday shows how much you can spend each day until the next one.
            </Empty>
          )}
        </Card>
        <Card title="Coming up" icon="bell">
          <ul className="list">
            <li className="list-row">
              <span className="ico" aria-hidden="true">
                <Icon name="income" />
              </span>
              <span className="grow">
                Next payday
                <small className="muted block">{next ? `${niceDate(next.date)}${next.plusMinusDays > 0 ? `, give or take ${next.plusMinusDays} day${next.plusMinusDays === 1 ? '' : 's'}` : ''}` : 'After your first payment'}</small>
              </span>
              {next && <span className="chip static">{payLabel}</span>}
            </li>
            <li className="list-row">
              <span className="ico" aria-hidden="true">
                <Icon name="subscriptions" />
              </span>
              <span className="grow">
                {nextBill ? nextBill.b.name : 'Next bill'}
                <small className="muted block">{nextBill ? niceDate(nextBill.date) : <Link to="/subscriptions">Add your bills</Link>}</small>
              </span>
              {nextBill && <strong>−{money(nextBill.b.amount)}</strong>}
            </li>
            {top && (
              <li className="goal-mini">
                <div className="row-between small">
                  <span>{top.name}</span>
                  <span className="muted">
                    {money(top.saved)} of {money(top.target)}
                  </span>
                </div>
                <Bar value={top.saved} max={top.target} label={`${top.name} progress`} />
              </li>
            )}
          </ul>
        </Card>
      </div>

      <div className="row row-wide">
        <Card title="Latest activity" icon="activity" action={<Link className="btn btn-line btn-sm" to="/log">See all</Link>}>
          {activity.length ? (
            <ul className="list table-list">
              {activity.map((a) => (
                <li key={a.key} className="list-row">
                  <span className={`ico ${a.amount > 0 ? 'ico-in' : ''}`} aria-hidden="true">
                    {a.amount > 0 ? <Icon name="income" /> : <CategoryIcon id={a.cat} />}
                  </span>
                  <span className="grow">{a.label}</span>
                  <span className="chip static">{a.chip}</span>
                  <span className="muted cell-date">{niceDate(a.date)}</span>
                  <strong className={`cell-amt ${a.amount > 0 ? 'pos' : ''}`}>{a.amount > 0 ? `+${money(a.amount)}` : `−${money(-a.amount)}`}</strong>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Nothing yet. Add your first expense and it shows up here.</Empty>
          )}
        </Card>
        <Card title="Where it went" icon="budget">
          {cats.length ? (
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
          ) : (
            <Empty>Spending since your last payment shows here by category.</Empty>
          )}
        </Card>
      </div>
    </>
  );
}
