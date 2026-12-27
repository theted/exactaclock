import { describe, expect, test } from 'vitest';

import { describeSky, getSky } from './sky.js';

const luminance = hex => {
  const [r, g, b] = [1, 3, 5].map(i => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a, b) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};

describe('getSky', () => {
  test.each([false, true])(
    'keeps text readable at every height of the sun (preferDark %s)',
    preferDark => {
      for (let altitude = -90; altitude <= 90; altitude += 0.25) {
        const sky = getSky(altitude, { preferDark });
        for (const ink of [sky.ink, sky.inkSoft]) {
          for (const background of [sky.top, sky.middle]) {
            expect(contrast(ink, background)).toBeGreaterThanOrEqual(4.5);
          }
        }
      }
    }
  );

  test('brings the stars out only once it is dark', () => {
    expect(getSky(10).stars).toBe(0);
    expect(getSky(-20).stars).toBe(1);
  });

  test('names the light', () => {
    expect(describeSky(30)).toBe('Daylight');
    expect(describeSky(-3)).toBe('Civil twilight');
    expect(describeSky(-40)).toBe('Night');
  });
});
