import { describe, expect, it } from 'vitest';
import { isBackgroundId, isSafePhoto } from './backgrounds';

describe('backgrounds', () => {
  it('knows the presets and the photo option', () => {
    expect(isBackgroundId('ocean')).toBe(true);
    expect(isBackgroundId('photo')).toBe(true);
    expect(isBackgroundId('nope')).toBe(false);
    expect(isBackgroundId(undefined)).toBe(false);
  });

  it('accepts only plain image data URLs as a photo', () => {
    expect(isSafePhoto('data:image/jpeg;base64,/9j/4AAQSkZJRg==')).toBe(true);
    expect(isSafePhoto('data:image/png;base64,iVBORw0KGgo=')).toBe(true);
    // Anything that could break out of CSS url("…") or load from elsewhere is refused.
    expect(isSafePhoto('data:image/jpeg;base64,abc");}body{display:none')).toBe(false);
    expect(isSafePhoto('https://example.com/a.jpg')).toBe(false);
    expect(isSafePhoto('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false);
    expect(isSafePhoto(null)).toBe(false);
  });
});
