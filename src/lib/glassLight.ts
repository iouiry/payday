/**
 * Light on the glass: while a mouse moves over a glass panel, the panel gets `is-lit` and the
 * pointer's position (--mx, --my, in px from its corner). CSS draws a soft glow there and a bright
 * spot on the rim. Mouse only: touch and pens get nothing, since there is no hover on them.
 */
const GLASS = '.card:not(.banner):not(.hero), .side, .sample-banner';

export function startGlassLight(): void {
  if (typeof window === 'undefined' || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  let pending: PointerEvent | null = null;
  let lit: HTMLElement | null = null;

  function light(el: HTMLElement | null) {
    if (el === lit) return;
    lit?.classList.remove('is-lit');
    lit = el;
    el?.classList.add('is-lit');
  }

  function frame() {
    const e = pending;
    pending = null;
    if (!e) return;
    const el = (e.target instanceof Element ? e.target.closest<HTMLElement>(GLASS) : null) ?? null;
    light(el);
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${Math.round(e.clientX - r.left)}px`);
    el.style.setProperty('--my', `${Math.round(e.clientY - r.top)}px`);
  }

  document.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      if (!pending) requestAnimationFrame(frame);
      pending = e;
    },
    { passive: true },
  );
  document.documentElement.addEventListener('pointerleave', () => light(null));
  window.addEventListener('blur', () => light(null));
}
