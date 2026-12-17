import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../db';
import { CategoryIcon } from '../components/Icon';
import { useAll, useMoney, useSettings } from '../hooks';
import { Amount, Bar, CategorySelect, Card, DeleteButton, Empty, PageHead, parseAmount, Stat } from '../components/ui';
import { CATEGORIES, categoryLabel } from '../lib/categories';
import { niceDate, today } from '../lib/dates';
import { byCategory, currentIncome, sum } from '../lib/money';

function PlanInput({ category, planned }: { category: string; planned: number }) {
  const [v, setV] = useState(String(planned));
  return (
    <input
      className="input-sm"
      inputMode="decimal"
      aria-label={`Plan for ${categoryLabel(category)}`}
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => {
        const n = parseAmount(v);
        if (!Number.isNaN(n)) db.budgets.put({ category, planned: n });
        else setV(String(planned));
      }}
    />
  );
}

export default function BudgetPage() {
  const s = useSettings();
  const money = useMoney();
  const { ready, expenses, incomes, loans } = useAll();
  const plans = useLiveQuery(() => db.budgets.toArray(), []);
  const [newCat, setNewCat] = useState('groceries');
  if (!ready || !plans) return null;

  const t = today();
  const cur = currentIncome(incomes, expenses, loans, t);
  const start = cur.start ?? t.slice(0, 8) + '01';
  const actual = new Map(byCategory(expenses.filter((e) => e.date >= start && e.date <= t)).map((c) => [c.category, c.amount]));
  const planned = new Map(plans.map((p) => [p.category, p.planned]));
  const cats = [...new Set([...plans.map((p) => p.category), ...actual.keys()])].sort((a, b) => (actual.get(b) ?? 0) - (actual.get(a) ?? 0));
  const totalPlanned = sum(plans.map((p) => p.planned));
  const totalSpent = sum([...actual.values()]);
  const unplanned = CATEGORIES.filter((c) => !planned.has(c.id));

  return (
    <>
      <PageHead
        title="Budget"
        sub={
          <>
            Optional plans per category, compared with what you spent since {cur.start ? `your last payment (${niceDate(cur.start)})` : 'the start of the month'}.
          </>
        }
      />
      <div className="stats stats-3">
        <Stat icon="budget" label="Planned">
          <p className="value"><Amount value={totalPlanned} /></p>
          {s.monthlyBudget > 0 && <p className="muted small">You wanted to live on {money(s.monthlyBudget)} per payday</p>}
        </Stat>
        <Stat icon="budget" label="Spent">
          <p className="value"><Amount value={totalSpent} /></p>
        </Stat>
        <Stat icon="budget" label="Left in the plan">
          <p className={`value ${totalPlanned - totalSpent < 0 ? 'neg' : 'accent'}`}><Amount value={totalPlanned - totalSpent} /></p>
        </Stat>
      </div>
      <Card title="By category" icon="budget">
        {cats.length === 0 && <Empty>No plans yet. Add a category below. You don't have to plan every category.</Empty>}
        <ul className="list">
          {cats.map((c) => {
            const p = planned.get(c);
            const a = actual.get(c) ?? 0;
            const over = p !== undefined && a > p;
            return (
              <li key={c} className="budget-row">
                <div className="row-between">
                  <span>
                    <CategoryIcon id={c} /> {categoryLabel(c)}
                  </span>
                  <span className="budget-nums">
                    <strong className={over ? 'neg' : ''}>{money(a)}</strong>
                    <span className="muted"> of </span>
                    {p !== undefined ? (
                      <PlanInput key={p} category={c} planned={p} />
                    ) : (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => db.budgets.put({ category: c, planned: Math.ceil(a) })}>
                        Plan it
                      </button>
                    )}
                  </span>
                </div>
                {p !== undefined && (
                  <>
                    <Bar value={a} max={p} tone={over ? 'bad' : a > p * 0.8 ? 'warn' : 'ok'} label={`${categoryLabel(c)} budget used`} />
                    <div className="row-between muted small">
                      <span>{over ? `${money(a - p)} over` : `${money(p - a)} left`}</span>
                      <DeleteButton label="Remove plan" title={`Remove the ${categoryLabel(c)} plan?`} message="What you spent stays in your log. Only the plan goes." confirmLabel="Remove" onDelete={() => db.budgets.delete(c)} />
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
        {unplanned.length > 0 && (
          <div className="inline-add">
            <CategorySelect id="b-new" value={unplanned.some((u) => u.id === newCat) ? newCat : unplanned[0].id} onChange={setNewCat} />
            <button
              type="button"
              className="btn btn-primary btn-plus"
              onClick={() => {
                const c = unplanned.some((u) => u.id === newCat) ? newCat : unplanned[0].id;
                db.budgets.put({ category: c, planned: 0 });
              }}
            >
              Add a plan
            </button>
          </div>
        )}
      </Card>
    </>
  );
}
