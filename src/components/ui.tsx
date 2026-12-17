import { Link } from 'react-router-dom';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { CATEGORIES } from '../lib/categories';
import { Icon } from './Icon';
import { useSettings } from '../hooks';

/** The white banner at the top of each page: big light title + one line under it. */
export function PageHead({ title, sub, action }: { title: string; sub?: ReactNode; action?: ReactNode }) {
  return (
    <header className="card banner">
      <div>
        <h1>{title}</h1>
        {sub && <p className="banner-sub">{sub}</p>}
      </div>
      <div className="banner-actions">
        {action}
        {title !== 'Daily log' && (
          // One filled button per screen: lime only on Overview, where adding an expense is the main action.
          <Link className={`btn ${title === 'Overview' ? 'btn-lime' : 'btn-line'} head-add`} to="/log">
            <Icon name="plus" />
            Add an expense
          </Link>
        )}
      </div>
    </header>
  );
}

/** A card. With an icon, the title gets the sage icon tile in front of it. */
export function Card({ title, icon, children, className = '', action }: { title?: ReactNode; icon?: string; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section className={`card ${className}`}>
      {(title || action) && (
        <div className="card-head">
          {title && (
            <h2 className="card-title">
              {icon && (
                <span className="tile">
                  <Icon name={icon} />
                </span>
              )}
              {title}
            </h2>
          )}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** A big money figure: the number, then the currency code small and grey (like "1,250 MAD"). */
export function Amount({ value, className = '' }: { value: number; className?: string }) {
  const { currency } = useSettings();
  const decimals = !Number.isInteger(Math.round(value * 100) / 100);
  const n = new Intl.NumberFormat(undefined, { minimumFractionDigits: decimals ? 2 : 0, maximumFractionDigits: decimals ? 2 : 0 }).format(value);
  return (
    <span className={`amount ${className}`}>
      {n}
      <small>{currency}</small>
    </span>
  );
}

/** A stat card: icon tile + label on top, a big figure, then a note. */
export function Stat({ icon, label, children, className = '', size = 'md' }: { icon: string; label: string; children: ReactNode; className?: string; size?: 'lg' | 'md' }) {
  return (
    <section className={`card stat stat-${size} ${className}`}>
      <div className="stat-head">
        <span className="tile tile-stat">
          <Icon name={icon} />
        </span>
        <h2 className="stat-label">{label}</h2>
      </div>
      {children}
    </section>
  );
}

export function Bar({ value, max, tone = 'ok', label }: { value: number; max: number; tone?: 'ok' | 'warn' | 'bad'; label: string }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className={`bar bar-${tone}${pct >= 100 ? ' bar-done' : ''}`} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
      <div style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}

export function CategorySelect({ value, onChange, id }: { value: string; onChange: (v: string) => void; id?: string }) {
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
      {CATEGORIES.map((c) => (
        <option key={c.id} value={c.id}>
          {c.label}
        </option>
      ))}
    </select>
  );
}

/**
 * An iPhone-style alert in the middle of the screen: a title, one line, Cancel and a red action.
 * A real modal <dialog>: the page behind can't be reached, Tab stays inside, Escape cancels, and
 * focus starts on Cancel so Enter never deletes by accident.
 */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Delete',
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.classList.remove('is-closing');
      d.showModal();
    } else if (!open && d.open) d.close();
  }, [open]);

  // Fade out, then close; a second press while fading does nothing.
  function leave(then: () => void) {
    const d = ref.current;
    if (!d || d.classList.contains('is-closing')) return;
    d.classList.add('is-closing');
    window.setTimeout(() => {
      d.close();
      then();
    }, 160);
  }

  return createPortal(
    <dialog
      ref={ref}
      className="alert"
      aria-labelledby={`${id}-t`}
      aria-describedby={message ? `${id}-m` : undefined}
      onCancel={(e) => {
        e.preventDefault(); // Escape: fade out like Cancel
        leave(onCancel);
      }}
    >
      <div className="alert-text">
        <h2 id={`${id}-t`}>{title}</h2>
        {message && <p id={`${id}-m`}>{message}</p>}
      </div>
      <div className="alert-actions">
        <button type="button" autoFocus onClick={() => leave(onCancel)}>
          Cancel
        </button>
        <button type="button" className="is-destructive" onClick={() => leave(onConfirm)}>
          {confirmLabel}
        </button>
      </div>
    </dialog>,
    document.body,
  );
}

/** A delete button that asks in an alert first. */
export function DeleteButton({
  onDelete,
  label = 'Delete',
  title = 'Delete this?',
  message = "This can't be undone.",
  confirmLabel = 'Delete',
}: {
  onDelete: () => void;
  label?: string;
  title?: string;
  message?: ReactNode;
  confirmLabel?: string;
}) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <button type="button" className="btn btn-ghost btn-sm" aria-haspopup="dialog" onClick={() => setAsking(true)}>
        {label}
      </button>
      <ConfirmDialog
        open={asking}
        title={title}
        message={message}
        confirmLabel={confirmLabel}
        onCancel={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false);
          onDelete();
        }}
      />
    </>
  );
}

/** Parse a typed amount like "12,50" or "1 200.5". Returns NaN if invalid. */
export function parseAmount(s: string): number {
  const cleaned = s.replace(/\s/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return NaN;
  return Number(cleaned);
}

export function Field({ label, htmlFor, children, hint }: { label: string; htmlFor: string; children: ReactNode; hint?: string }) {
  return (
    <div className="field">
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {hint && <small className="muted">{hint}</small>}
    </div>
  );
}

/** "+ Label" — the soft sage button used for every main action. */
export function PlusLabel({ children }: { children: ReactNode }) {
  return (
    <>
      <span className="plus" aria-hidden="true">
        +
      </span>
      {children}
    </>
  );
}
