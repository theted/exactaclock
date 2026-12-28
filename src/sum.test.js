import { describe, expect, test } from 'vitest';

import { getExactTime } from './exactaclock.js';
import { barGeometry, clockFaces, formatTerm, sumTerms } from './sum.js';

describe('the sum', () => {
  const stockholm = { lat: 59.3293, lng: 18.0686 };
  const at = ms =>
    getExactTime(stockholm, new Date(Date.parse('2026-02-11T11:00:00Z') + ms));

  test('adds up to the second, at any instant', () => {
    for (let ms = 0; ms < 3000; ms += 137) {
      const result = at(ms);
      const { place, season, total } = sumTerms(result);
      const { zone, mean, sun } = clockFaces(result);
      expect(place).toBe(736);
      expect(place + season).toBe(total);
      expect(sun - zone).toBe(total * 1000);
      expect(mean - zone).toBe(place * 1000);
      // Never more than half a second from the unrounded sun time.
      const shown = result.apparentTime - result.standardTime;
      expect(Math.abs(total * 1000 - shown)).toBeLessThanOrEqual(501);
    }
  });

  test('keeps its terms still while the clock runs through a second', () => {
    const seen = new Set();
    for (let ms = 0; ms < 5000; ms += 50) {
      seen.add(JSON.stringify(sumTerms(at(ms))));
    }
    expect(seen.size).toBe(1);
  });

  test('turns every clock on the same instant', () => {
    const second = ms =>
      Object.values(clockFaces(at(ms))).map(face => face.getTime());
    expect(second(999)).toEqual(second(0));
    expect(second(1000)).toEqual(second(0).map(time => time + 1000));
  });

  test('writes each term with its sign', () => {
    expect(formatTerm(736)).toBe('+ 12 min 16 s');
    expect(formatTerm(-854)).toBe('− 14 min 14 s');
    expect(formatTerm(0)).toBe('+ 0 s');
  });

  test('draws bars from one running total to the next', () => {
    expect(barGeometry(0, 1500)).toEqual({ left: 50, width: 25 });
    expect(barGeometry(1500, -1500)).toEqual({ left: 25, width: 50 });
    expect(barGeometry(0, 9000).width).toBe(50);
  });
});
