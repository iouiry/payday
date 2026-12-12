import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { db } from '../db';
import { CategoryIcon } from '../components/Icon';
import { useAll, useMoney } from '../hooks';
import type { Wish } from '../types';
import { Bar, Card, DeleteButton, Empty, Field, PageHead, parseAmount } from '../components/ui';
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

function WishCard({ w, left }: { w: Wish; left: number | null }) {
  const money = useMoney();
  const [v, setV] = useState('');
  const toGo = Math.max(0, round2(w.price - w.saved));
  return (
    <section className={`card wish ${w.status === 'bought' ? 'is-bought' : ''}`}>
      <div className="wish-photo">{w.photo ? <img src={w.photo} alt={w.name} /> : <CategoryIcon id="gifts" />}</div>
      <div className="wish-body">
        <div className="row-between">
          <h2>{w.name}</h2>
          <span className="price-pill">{money(w.price)}</span>
        </div>
        {w.status === 'want' ? (
          <>
            <Bar value={w.saved} max={w.price} label={`Saved for ${w.name}`} />
            <p className="muted small">
              {money(w.saved)} saved · {toGo > 0 ? `${money(toGo)} to go` : 'ready to buy'}
              {left !== null && toGo > 0 && left - toGo < 0 && ' · more than what is left of this income'}
            </p>
            <div className="inline-add">
              <input className="input-sm" inputMode="decimal" aria-label={`Put money aside for ${w.name}`} placeholder="Set aside" value={v} onChange={(e) => setV(e.target.value)} />
              <button
                type="button"
                className="btn btn-soft btn-sm"
                onClick={() => {
                  const n = parseAmount(v);
                  if (Number.isNaN(n) || n <= 0) return;
                  db.wishes.update(w.id!, { saved: Math.min(w.price, round2(w.saved + n)) });
                  setV('');
                }}
              >
                Add
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => db.wishes.update(w.id!, { status: 'bought', boughtAt: today() })}>
                Bought it
              </button>
              <DeleteButton onDelete={() => db.wishes.delete(w.id!)} />
            </div>
          </>
        ) : (
          <div className="row-between">
            <span className="muted small">
              Bought {w.boughtAt && niceDate(w.boughtAt)}. <Link to="/log">Add the real price to your log.</Link>
            </span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => db.wishes.update(w.id!, { status: 'want', boughtAt: null })}>
              Undo
            </button>
          </div>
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
  if (!wishes || !ready) return null;

  const cur = currentIncome(incomes, expenses, loans, today());
  const left = cur.income ? cur.left : null;
  const want = wishes.filter((w) => w.status === 'want');
  const bought = wishes.filter((w) => w.status === 'bought');

  async function submit(e: FormEvent) {
    e.preventDefault();
    const p = parseAmount(price);
    if (!name.trim() || Number.isNaN(p) || p <= 0) {
      setError('Give it a name and an expected price.');
      return;
    }
    setError('');
    await db.wishes.add({ name: name.trim(), price: p, saved: 0, photo, status: 'want', addedAt: today(), boughtAt: null });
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
        <form onSubmit={submit} className="form-row" noValidate>
          <Field label="What" htmlFor="w-n">
            <input id="w-n" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Expected price" htmlFor="w-p">
            <input id="w-p" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
          </Field>
          <Field label="Photo (optional)" htmlFor="w-f">
            <input
              id="w-f"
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
          </Field>
          {photo && <img className="thumb" src={photo} alt="Chosen photo" />}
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
          <WishCard key={w.id} w={w} left={left} />
        ))}
      </div>
      {bought.length > 0 && (
        <>
          <h2 className="section-title">Bought</h2>
          <div className="grid-cards">
            {bought.map((w) => (
              <WishCard key={w.id} w={w} left={left} />
            ))}
          </div>
        </>
      )}
    </>
  );
}
