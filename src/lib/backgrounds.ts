/**
 * Backgrounds behind the glass. Each preset is painted in CSS (styles.css, "Backgrounds"),
 * with a day and a night version, so nothing is downloaded and the app stays offline-first.
 * "photo" uses a picture the user picked; it is shrunk and kept on this device only.
 */
export const BACKGROUNDS = [
  { id: 'room', label: 'Room' },
  { id: 'dawn', label: 'Dawn' },
  { id: 'ocean', label: 'Ocean' },
  { id: 'forest', label: 'Forest' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'aurora', label: 'Aurora' },
  { id: 'plain', label: 'Plain' },
] as const;

export type BackgroundId = (typeof BACKGROUNDS)[number]['id'] | 'photo';

export function isBackgroundId(v: unknown): v is BackgroundId {
  return v === 'photo' || BACKGROUNDS.some((b) => b.id === v);
}

/** Only small, plain image data URLs are accepted, so a backup file can't slip anything else into the page's CSS. */
export function isSafePhoto(v: unknown): v is string {
  return typeof v === 'string' && v.length < 4_000_000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(v);
}

/** Shrink a picture so its longest side is at most `max` px and store it as a JPEG data URL. */
export async function shrinkPhoto(file: File, max = 640, quality = 0.8): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c.toDataURL('image/jpeg', quality);
}
