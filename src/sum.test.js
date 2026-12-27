import { describe, expect, test } from 'vitest';

import { getExactTime } from './exactaclock.js';
import { barGeometry, formatTerm, sumTerms } from './sum.js';

describe('the sum', () => {
  test('adds up to the second, at any instant', () => {
    for (let ms = 0; ms < 3000; ms += 137) {
      const result = getExactTime(
        { lat: 59.3293, lng: 18.0686 },
        new Date(Date.parse('2026-02-11T11:00:00Z') + ms)
      );
      const { place, season, total } = sumTerms(result);
      const whole = date => Math.floor(date.getTime() / 1000);
      expect(place).toBe(736);
      expect(place + season).toBe(total);
      expect(whole(result.standardTime) + total).toBe(
        whole(result.apparentTime)
      );
    }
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
