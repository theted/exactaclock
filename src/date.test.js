import { describe, expect, test } from 'vitest';

import { addDays, dayOfYear, daysInYear, shiftToDay } from './date.js';

const today = new Date('2026-12-27T10:30:00Z');

describe('looking at another day', () => {
  test('counts days from the start of the year', () => {
    expect(dayOfYear(new Date('2026-01-01T00:00:00Z'))).toBe(0);
    expect(dayOfYear(today)).toBe(360);
    expect(daysInYear(2026)).toBe(365);
    expect(daysInYear(2028)).toBe(366);
  });

  test('keeps the time of day', () => {
    const other = addDays(today, shiftToDay(today, 41));
    expect(other.toISOString()).toBe('2026-02-11T10:30:00.000Z');
  });
});
