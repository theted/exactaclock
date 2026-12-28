import { describe, expect, test } from 'vitest';

import {
  analemmaLabel,
  analemmaPoint,
  analemmaX,
  analemmaY,
  analemmaYear,
  dayArc,
  describeDaylight,
  monthNameX
} from './charts.js';

const stockholm = { lat: 59.3293, lng: 18.0686 };

describe('analemma', () => {
  test('puts the clock in the middle and summer on top in both hemispheres', () => {
    expect(analemmaX(0)).toBe(200);
    expect(analemmaY(20, 50)).toBeLessThan(analemmaY(-20, 50));
    expect(analemmaY(-20, -34)).toBeLessThan(analemmaY(20, -34));
  });

  test('has a point for every day, leap years included', () => {
    expect(analemmaYear(2024, stockholm)).toHaveLength(366);
    expect(analemmaYear(2025, stockholm)).toHaveLength(365);
  });

  test('never writes a month across the clock line', () => {
    const line = analemmaX(0);
    for (let x = 20; x <= 380; x += 1) {
      for (const isEast of [true, false]) {
        const at = monthNameX(x, isEast);
        if (at === null) continue;
        const [from, to] = isEast ? [at, at + 27] : [at - 27, at];
        expect(from > line || to < line).toBe(true);
        expect(Math.abs(at - x)).toBeLessThanOrEqual(40);
      }
    }
  });

  test('measures the same difference as the clock', () => {
    const noon = Date.parse('2025-02-11T12:00Z');
    // 12 min 16 s for the longitude, 14 min 12 s late for the season.
    expect(analemmaPoint(noon, stockholm).minutes).toBeCloseTo(-1.95, 1);
    expect(analemmaLabel(-1.95)).toBe('1 min 57 s behind');
  });
});

describe('dayArc', () => {
  test('runs from midnight to midnight on the zone clock', () => {
    const arc = dayArc(Date.parse('2025-11-03T12:00Z'), stockholm);
    expect(new Date(arc.start).toISOString()).toBe('2025-11-02T23:00:00.000Z');
    expect(describeDaylight(arc)).toBe(
      'Sunrise 07:12, sunset 15:49 on the zone clock.'
    );
  });

  test('says so when there is no sunrise', () => {
    const arc = dayArc(Date.parse('2025-12-21T12:00Z'), {
      lat: 78.2,
      lng: 15.6
    });
    expect(describeDaylight(arc)).toBe('The sun does not rise on this day.');
  });
});
