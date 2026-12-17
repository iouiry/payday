import { useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { useAll, useMoney, useSettings } from '../hooks';
import { Card, Empty, PageHead } from '../components/ui';
import { addMonths, dayNumber, fromDayNumber, monthLabel, niceDate, today } from '../lib/dates';
import { billOccurrences, predictNextPayday, sum } from '../lib/money';

interface Item {
  date: string;
  label: string;
  amount: number;
  kind: 'bill' | 'payday' | 'paid';
  early?: boolean;
}

export default function CalendarPage() {
  const s = useSettings();
  const money = useMoney();
  const { ready, bills, incomes } = useAll();
  const [month, setMonthRaw] = useState(today().slice(0, 7) + '-01');
  const [slide, setSlide] = useState<'next' | 'prev' | 'same'>('same');
  // The month glides in from the side you clicked toward.
  const setMonth = (to: string) => {
    setSlide(to > month ? 'next' : to < month ? 'prev' : 'same');
    setMonthRaw(to);
  };
  if (!ready) return null;

  const first = month;
  const last = fromDayNumber(dayNumber(addMonths(first, 1)) - 1);
  const next = predictNextPayday(incomes, s.incomePattern, s.incomeEveryDays);
  const lastPay = incomes.length ? incomes[incomes.length - 1].date : null;

  const items: Item[] = [];
  for (const b of bills.filter((x) => x.active)) {
    for (const d of billOccurrences(b, first, last)) {
      // A bill is paid by the last payment received on or before its date. Warn if it lands before the predicted payday
      // while the money from the previous payment may be running low.
      items.push({ date: d, label: b.name, amount: b.amount, kind: 'bill', early: !!next && !!lastPay && d >= today() && d < next.date && d > lastPay && dayNumber(next.date) - dayNumber(d) <= 3 });
    }
  }
  for (const i of incomes.filter((x) => x.date >= first && x.date <= last)) items.push({ date: i.date, label: i.note || 'Payment received', amount: i.amount, kind: 'paid' });
  if (next && next.date >= first && next.date <= last) items.push({ date: next.date, label: 'Predicted payday', amount: 0, kind: 'payday' });
  items.sort((a, b) => (a.date < b.date ? -1 : 1));

  const lead = (new Date(dayNumber(first) * 86_400_000).getUTCDay() + 6) % 7; // Monday first
  const daysIn = dayNumber(last) - dayNumber(first) + 1;
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: daysIn }, (_, i) => fromDayNumber(dayNumber(first) + i))];
  const t = today();

  return (
    <>
      <PageHead title="Calendar" sub="Bills by date, and when the next payment should come." />
      <Card
        icon="calendar"
        title={monthLabel(first.slice(0, 7))}
        action={
          <div className="seg-btns">
            <button type="button" className="btn btn-ghost btn-sm" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}>
              ←
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMonth(today().slice(0, 7) + '-01')}>
              Today
            </button>
            <button type="button" className="btn btn-ghost btn-sm" aria-label="Next month" onClick={() => setMonth(addMonths(month, 1))}>
              →
            </button>
          </div>
        }
      >
        <div className="cal" key={month} data-slide={slide} role="grid" aria-label={`Calendar for ${monthLabel(first.slice(0, 7))}`}>
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
            <div key={d} className="cal-dow" role="columnheader">
              {d}
            </div>
          ))}
          {cells.map((d, i) => {
            if (!d) return <div key={`x${i}`} className="cal-cell cal-blank" />;
            const its = items.filter((x) => x.date === d);
            return (
              <div key={d} role="gridcell" style={{ '--i': i } as CSSProperties} className={`cal-cell ${d === t ? 'is-today' : ''} ${its.some((x) => x.kind !== 'bill') ? 'is-pay' : ''}`}>
                <span className="cal-num">{Number(d.slice(8))}</span>
                {its.map((x, j) => (
                  <span key={j} className={`cal-dot dot-${x.kind}`} title={x.label} />
                ))}
              </div>
            );
          })}
        </div>
        <p className="legend muted small">
          <span className="cal-dot dot-bill" /> bill <span className="cal-dot dot-paid" /> payment received <span className="cal-dot dot-payday" /> predicted payday
        </p>
      </Card>
      <Card title="This month, by date" icon="log">
        {items.length === 0 ? (
          <Empty>
            Nothing this month. Add your bills on the <Link to="/subscriptions">Subscriptions</Link> page.
          </Empty>
        ) : (
          <>
            <ul className="list">
              {items.map((x, i) => (
                <li key={i} className="list-row">
                  <span className="date-pill">{niceDate(x.date)}</span>
                  <span className="grow">
                    {x.label}
                    {x.kind === 'payday' && next && next.plusMinusDays > 0 && <small className="muted block">±{next.plusMinusDays} {next.plusMinusDays === 1 ? 'day' : 'days'}</small>}
                    {x.early && <small className="warn block">Close to payday, check you still have the money</small>}
                  </span>
                  {x.kind === 'bill' && <strong>−{money(x.amount)}</strong>}
                  {x.kind === 'paid' && <strong className="pos">+{money(x.amount)}</strong>}
                </li>
              ))}
            </ul>
            <p className="muted small total-line">Bills this month: {money(sum(items.filter((x) => x.kind === 'bill').map((x) => x.amount)))}</p>
          </>
        )}
      </Card>
    </>
  );
}
