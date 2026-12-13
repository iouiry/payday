/**
 * A money figure whose digits sit on little rolling strips, like a counter.
 * `intro` rolls every digit up from 0 once (the Overview's first view in a visit);
 * after that, when the value changes, only the digits that changed roll to their new place.
 * Screen readers get the plain text; the strips are hidden from them.
 */
import type { CSSProperties } from 'react';

const STRIP = '0123456789'.split('');

export function Rolling({ text, intro = false }: { text: string; intro?: boolean }) {
  const chars = [...text];
  let digitIndex = 0;
  return (
    <span className={`roll${intro ? ' roll-intro' : ''}`}>
      <span className="roll-sr">{text}</span>
      <span className="roll-face" aria-hidden="true">
        {chars.map((c, i) => {
          // Key from the right so "$95" → "$105" keeps the units strip in place.
          const key = chars.length - i;
          if (!/\d/.test(c)) {
            return (
              <span key={key} className="roll-ch">
                {c}
              </span>
            );
          }
          const style = { '--d': Number(c), '--i': digitIndex++ } as CSSProperties;
          return (
            <span key={key} className="roll-d" style={style}>
              <span className="roll-strip">
                {STRIP.map((n) => (
                  <span key={n}>{n}</span>
                ))}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
