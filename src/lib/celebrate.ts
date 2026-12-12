// A short burst of coins and notes rising from an element.
// Only for rare moments (a payment recorded, a goal reached). Skipped when the
// device asks for reduced motion; the on-screen message already says what happened.

const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';

export function coinBurst(from: Element | null, count = 14): void {
  if (!from || typeof window === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (typeof document.body.animate !== 'function') return;

  const r = from.getBoundingClientRect();
  const layer = document.createElement('div');
  layer.className = 'burst';
  layer.setAttribute('aria-hidden', 'true');
  layer.style.left = `${r.left + r.width / 2}px`;
  layer.style.top = `${r.top + r.height / 2}px`;
  document.body.appendChild(layer);

  const runs: Promise<unknown>[] = [];
  for (let i = 0; i < count; i++) {
    const piece = document.createElement('span');
    const isNote = i % 4 === 3;
    piece.className = isNote ? 'burst-note' : 'burst-coin';
    const face = document.createElement('span');
    piece.appendChild(face);
    layer.appendChild(piece);

    const dx = (Math.random() * 2 - 1) * (70 + Math.random() * 50);
    const peak = -(110 + Math.random() * 90);
    const spin = (Math.random() * 2 - 1) * (isNote ? 160 : 60);
    const duration = 950 + Math.random() * 350;
    const delay = i * 22;

    const fly = piece.animate(
      [
        { transform: 'translate(-50%, -50%) scale(0.6)', opacity: 0 },
        { offset: 0.14, transform: `translate(calc(-50% + ${dx * 0.3}px), calc(-50% + ${peak * 0.55}px)) scale(1)`, opacity: 1 },
        { offset: 0.6, transform: `translate(calc(-50% + ${dx * 0.85}px), calc(-50% + ${peak}px)) rotate(${spin * 0.6}deg)`, opacity: 1 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${peak + 46}px)) rotate(${spin}deg) scale(0.9)`, opacity: 0 },
      ],
      { duration, delay, easing: EASE_OUT, fill: 'backwards' },
    );
    // Coins turn on their edge as they fly; notes flutter.
    face.animate(
      isNote
        ? [{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(55deg)' }, { transform: 'rotateX(0deg)' }]
        : [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0.18)' }, { transform: 'scaleX(1)' }],
      { duration: isNote ? 420 : 360, delay, iterations: Math.ceil(duration / 360), easing: 'ease-in-out' },
    );
    runs.push(fly.finished.catch(() => undefined));
  }
  void Promise.all(runs).then(() => layer.remove());
}
