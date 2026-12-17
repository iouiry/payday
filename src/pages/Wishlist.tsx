import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { db } from '../db';
import { confirmSubmit } from '../lib/confirm';
import { CategoryIcon } from '../components/Icon';
import { useAll, useMoney } from '../hooks';
import type { Wish } from '../types';
import { Card, DeleteButton, Empty, Field, PageHead, parseAmount } from '../components/ui';
import { niceDate, today } from '../lib/dates';
import { currentIncome, round2 } from '../lib/money';

/** Shrink a photo to at most 640 px and store it as a JPEG data URL (it stays on the device). */
async function shrinkPhoto(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 640 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.8);
}

function WishCard({ w, left, fresh }: { w: Wish; left: number | null; fresh: boolean }) {
  const money = useMoney();
  const [v, setV] = useState('');
  const toGo = Math.max(0, round2(w.price - w.saved));
  const pct = w.price > 0 ? Math.max(0, Math.min(100, (w.saved / w.price) * 100)) : 0;
  const bought = w.status === 'bought';
  const tooMuch = left !== null && toGo > 0 && left - toGo < 0;

  function setAside(e: FormEvent) {
    e.preventDefault();
    const n = parseAmount(v);
    if (Number.isNaN(n) || n <= 0) return;
    db.wishes.update(w.id!, { saved: Math.min(w.price, round2(w.saved + n)) });
    setV('');
  }

  return (
    <section className={`card wish${bought ? ' is-bought' : ''}${fresh ? ' is-fresh' : ''}`} aria-labelledby={`wish-${w.id}`}>
      <div className="wish-photo">
        {w.photo ? <img src={w.photo} alt="" /> : <CategoryIcon id="gifts" />}
        <span className="wish-chip">{bought ? 'Bought' : money(w.price)}</span>
      </div>
      <div className="wish-body">
        <h2 id={`wish-${w.id}`}>{w.name}</h2>
        {!bought ? (
          <>
            <p className="wish-saved">
              <b>{money(w.saved)}</b> <span className="muted">saved of {money(w.price)}</span>
            </p>
            <div
              className={`wish-meter${pct >= 100 ? ' is-full' : ''}`}
              role="progressbar"
              aria-label={`Saved for ${w.name}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(pct)}
            >
              <div style={{ transform: `scaleX(${pct / 100})` }} />
            </div>
            <p className={`wish-note${tooMuch ? ' is-warn' : ''}`}>
              {toGo > 0 ? `${money(toGo)} to go` : 'Ready to buy'}
              {tooMuch && '. That is more than what is left of this income.'}
            </p>
            {toGo > 0 && (
              <form className="wish-aside" onSubmit={setAside}>
                <input
                  inputMode="decimal"
                  aria-label={`Amount to set aside for ${w.name}`}
                  placeholder="Set aside"
                  value={v}
                  onChange={(e) => setV(e.target.value)}
                />
                <button type="submit" className="btn btn-sm">
                  Add
                </button>
              </form>
            )}
            <div className="wish-actions">
              <button type="button" className="btn btn-sm" onClick={() => db.wishes.update(w.id!, { status: 'bought', boughtAt: today() })}>
                Bought it
              </button>
              <DeleteButton onDelete={() => db.wishes.delete(w.id!)} />
            </div>
          </>
        ) : (
          <>
            <p className="wish-note">
              Bought {w.boughtAt && niceDate(w.boughtAt)}. <Link to="/log">Add the real price to your log.</Link>
            </p>
            <div className="wish-actions">
              <button type="button" className="btn btn-sm" onClick={() => db.wishes.update(w.id!, { status: 'want', boughtAt: null })}>
                Undo
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

export default function WishlistPage() {
  const money = useMoney();
  const wishes = useLiveQuery(() => db.wishes.toArray(), []);
  const { ready, incomes, expenses, loans } = useAll();
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [freshId, setFreshId] = useState<number | null>(null);
  if (!wishes || !ready) return null;

  const cur = currentIncome(incomes, expenses, loans, today());
  const left = cur.income ? cur.left : null;
  const want = wishes.filter((w) => w.status === 'want');
  const bought = wishes.filter((w) => w.status === 'bought');

  async function submit(e: FormEvent) {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const p = parseAmount(price);
    if (!name.trim() || Number.isNaN(p) || p <= 0) {
      setError('Give it a name and an expected price.');
      return;
    }
    setError('');
    const id = await db.wishes.add({ name: name.trim(), price: p, saved: 0, photo, status: 'want', addedAt: today(), boughtAt: null });
    confirmSubmit(form);
    setFreshId(id as number);
    setName('');
    setPrice('');
    setPhoto(null);
  }

  return (
    <>
      <PageHead
        title="Wish list"
        sub={
          <>
            Things you want to buy. Not spending until you buy them.
            {left !== null && ` Left from this income: ${money(left)}.`}
          </>
        }
      />
      <Card title="Add something" icon="plus">
        <form onSubmit={submit} className="form-row wish-form" noValidate>
          <Field label="What" htmlFor="w-n">
            <input id="w-n" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Expected price" htmlFor="w-p">
            <input id="w-p" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
          </Field>
          <div className="field wish-pick">
            <span className="wish-pick-label" aria-hidden="true">Photo (optional)</span>
            <label className={`wish-pick-tile${photo ? ' has-photo' : ''}`} htmlFor="w-f">
              {photo ? <img src={photo} alt="" /> : <span aria-hidden="true">+</span>}
              <span className="sr-only">{photo ? 'Change the photo (optional)' : 'Choose a photo (optional)'}</span>
            </label>
            <input
              id="w-f"
              className="sr-only"
              type="file"
              accept="image/*"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  setPhoto(await shrinkPhoto(f));
                } catch {
                  setError('That photo could not be read.');
                }
              }}
            />
          </div>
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
      {want.length === 0 && <Empty>Nothing on your list.</Empty>}
      <div className="grid-cards">
        {want.map((w) => (
          <WishCard key={w.id} w={w} left={left} fresh={w.id === freshId} />
        ))}
      </div>
      {bought.length > 0 && (
        <>
          <h2 className="section-title">Bought</h2>
          <div className="grid-cards">
            {bought.map((w) => (
              <WishCard key={w.id} w={w} left={left} fresh={w.id === freshId} />
            ))}
          </div>
        </>
      )}
    </>
  );
}
