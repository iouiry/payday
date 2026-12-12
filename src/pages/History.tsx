import { Fragment, useState } from 'react';
import { Bar as RBar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAll, useMoney } from '../hooks';
import { Card, Empty, PageHead } from '../components/ui';
import { CategoryIcon } from '../components/Icon';
import { categoryLabel } from '../lib/categories';
import { monthLabel } from '../lib/dates';
import { monthTotals } from '../lib/money';

export default function HistoryPage() {
  const money = useMoney();
  const { ready, expenses, incomes, loans } = useAll();
  const [open, setOpen] = useState<string | null>(null);
  if (!ready) return null;

  const months = monthTotals(expenses, incomes, loans);
  const chart = [...months]
    .slice(0, 12)
    .reverse()
    .map((m) => ({ name: monthLabel(m.month, 'short'), Income: m.income, Spent: m.spent, Lent: m.lent }));

  return (
    <>
      <PageHead title="History" sub="Month by month: what came in, what went out, what you kept." />
      {months.length === 0 ? (
        <Empty>Your months will show up here once you add income or spending.</Empty>
      ) : (
        <>
          <Card title="Last 12 months" icon="history">
            <div className="chart" role="img" aria-label="Bar chart of income, spending and money lent per month">
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={chart} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--grid)" />
                  <XAxis dataKey="name" tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={false} tickLine={false} width={48} />
                  <Tooltip
                    formatter={(v) => money(Number(v))}
                    contentStyle={{ background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 12, color: 'var(--fg)' }}
                    cursor={{ fill: 'var(--soft)' }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} formatter={(v) => <span style={{ color: 'var(--fg)' }}>{v}</span>} />
                  <RBar dataKey="Income" fill="var(--sage)" radius={[6, 6, 0, 0]} />
                  <RBar dataKey="Spent" fill="var(--chart-2)" radius={[6, 6, 0, 0]} />
                  <RBar dataKey="Lent" fill="var(--chart-3)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card title="Every month" icon="calendar">
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Month</th>
                    <th scope="col" className="num">
                      Income
                    </th>
                    <th scope="col" className="num">
                      Spent
                    </th>
                    <th scope="col" className="num">
                      Lent
                    </th>
                    <th scope="col" className="num">
                      Kept
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {months.map((m) => (
                    <Fragment key={m.month}>
                      <tr>
                        <th scope="row">
                          <button type="button" className="link-btn" aria-expanded={open === m.month} onClick={() => setOpen(open === m.month ? null : m.month)}>
                            {monthLabel(m.month, 'short')}
                          </button>
                        </th>
                        <td className="num">{money(m.income)}</td>
                        <td className="num">{money(m.spent)}</td>
                        <td className="num">
                          {money(m.lent)}
                          {m.repaid > 0 && <small className="muted block">{money(m.repaid)} back</small>}
                        </td>
                        <td className={`num ${m.kept < 0 ? 'neg' : 'pos'}`}>{money(m.kept)}</td>
                      </tr>
                      {open === m.month && (
                        <tr className="detail">
                          <td colSpan={5}>
                            {m.categories.length ? (
                              <ul className="chips-list">
                                {m.categories.map((c) => (
                                  <li key={c.category} className="chip static">
                                    <CategoryIcon id={c.category} /> {categoryLabel(c.category)} <strong>{money(c.amount)}</strong>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <span className="muted">No spending this month.</span>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </>
  );
}
