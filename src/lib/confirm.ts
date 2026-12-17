/**
 * Turn a form's submit button into a tick for a moment, so a saved change is felt as well as seen.
 * Call it after the save succeeded. The button keeps its text for screen readers (the page's own
 * status line announces the result); only the picture changes.
 */
export function confirmSubmit(form: HTMLFormElement | null) {
  const btn = form?.querySelector<HTMLButtonElement>('button[type="submit"]');
  if (!btn) return;
  btn.classList.remove('is-done');
  void btn.offsetWidth; // restart the animation when saving twice in a row
  btn.classList.add('is-done');
  window.clearTimeout(Number(btn.dataset.doneTimer));
  btn.dataset.doneTimer = String(window.setTimeout(() => btn.classList.remove('is-done'), 1100));
}
