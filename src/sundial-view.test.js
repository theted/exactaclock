import { describe, expect, test } from 'vitest';

import { getExactTime } from './exactaclock.js';
import { createDial, gnomonFor } from './sundial.js';
import { drawSheet, gnomonPattern } from './sundial-draw.js';
import {
  clockOffset,
  describeDial,
  describeReading,
  dialOffset,
  goodForKm,
  zoneClock
} from './sundial-view.js';

const malmo = { lat: 55.605, lng: 13.0038 };
const noon = iso => Date.parse(`${iso.slice(0, 10)}T12:00Z`);
const read = (iso, place, choice, seen = {}) => {
  const result = getExactTime(place, new Date(iso));
  const clock = clockOffset(result);
  return describeReading(result, {
    choice,
    clock,
    offset: dialOffset(choice, clock, result),
    isUp: true,
    day: noon(iso),
    ...seen
  });
};

describe('the dial in words', () => {
  test('says where a dial made here is right', () => {
    expect(describeDial(getExactTime(malmo), 60)).toBe(
      'Print it, fold it, put it in the sun. Its hour lines are spaced for 55.6° N and are turned 8 minutes for your longitude. That makes it right to the minute for 16 km to the east and west.'
    );
    // A minute of sun is a quarter of a degree: 27.8 km on the equator.
    expect(goodForKm(0)).toBeCloseTo(27.8, 1);
    expect(describeDial(getExactTime({ lat: 90, lng: 0 }), 0)).toMatch(
      /^[^,]+, fold it, put it in the sun\. Its hour lines are spaced for 90\.0° N and need no turning for your longitude\.$/
    );
  });

  test('takes the shadow to the clock', () => {
    const at = '2026-12-28T11:20:30Z';
    expect(read(at, malmo, 'zone')).toBe(
      'The shadow stands at 12:19. The sun is running 1 min 31 s late, so a clock shows 12:20.'
    );
    expect(read(at, malmo, 'summer')).toMatch(/at 13:19\..* shows 13:20\.$/);
    expect(read(at, malmo, 'sun')).toMatch(/at 12:11, the same sun time/);
  });

  test('says when there is a shadow again', () => {
    const down = { isUp: false };
    expect(read('2026-12-28T05:00Z', malmo, 'zone', down)).toMatch(
      /no shadow to read\. It rises at 08:36 on a UTC\+1 clock\.$/
    );
    expect(read('2026-12-28T20:00Z', malmo, 'sun', down)).toMatch(
      /It rises at 08:3[67] on a UTC\+1 clock\.$/
    );
    expect(
      read('2026-12-28T11:00Z', { lat: 69.65, lng: 18.96 }, 'zone', down)
    ).toMatch(/It is back on .*15.*\.$/);
  });

  test('knows a sun on the horizon from one that is down', () => {
    // Up by the page's own times for sunrise and sunset, and no shadow yet.
    const low = { isUp: false };
    const kiruna = { lat: 67.8558, lng: 20.2253 };
    for (const [at, place] of [
      ['2027-01-02T07:40Z', malmo],
      ['2027-01-02T14:44Z', malmo],
      ['2027-01-03T10:45Z', kiruna]
    ]) {
      expect(read(at, place, 'zone', low)).toBe(
        'The sun is up, but too low to throw a shadow on the plate.'
      );
    }
    expect(read('2027-01-02T07:30Z', malmo, 'zone', low)).toMatch(
      /^The sun is down.* rises at 08:36/
    );
  });

  test('names clocks as the rest of the page does', () => {
    expect([60, 0, -300, 330, -210].map(zoneClock)).toEqual([
      'UTC+1',
      'UTC+0',
      'UTC-5',
      'UTC+5:30',
      'UTC-3:30'
    ]);
  });

  test('goes by the clock on the wall where the visitor stands', () => {
    const paris = getExactTime({ lat: 48.8566, lng: 2.3522 });
    expect(clockOffset(paris)).toBe(0);
    expect(clockOffset(paris, 60)).toBe(60);
    expect(describeDial(paris, 60)).toContain('are turned 51 minutes');
    // A phone still on Tokyo time says nothing about Paris.
    expect(clockOffset(paris, 540)).toBe(0);
    // Tonga keeps UTC+13, which reads the same as UTC-11 and not as its zone.
    const tonga = getExactTime({ lat: -21.13, lng: -175.2 });
    expect(clockOffset(tonga, 780)).toBe(-660);
  });
});

describe('the paper', () => {
  const gap = (a, b) => Math.hypot(a.u - b.u, a.v - b.v);

  test.each([1.35, 25, 55.605, -33.9, 69.65, 90])(
    'folds into the gnomon for %f°',
    latitude => {
      const gnomon = gnomonFor(latitude);
      const { half, height, width } = gnomonPattern(gnomon);
      const { start, tip, foot } = gnomon;
      // Same lengths flat as standing up, so it fits the plate and the angle.
      expect(gap(half.start, half.corner)).toBeCloseTo(start.z, 9);
      expect(gap(half.corner, half.end)).toBeCloseTo(foot, 9);
      expect(gap(half.start, half.tip)).toBeCloseTo(
        Math.hypot(tip.y - start.y, tip.z - start.z),
        9
      );
      expect(gap(half.corner, half.tip)).toBeCloseTo(
        Math.hypot(tip.y, tip.z),
        9
      );
      // Room for it left of the text and below the plate, on A4.
      expect(width).toBeLessThan(95);
      expect(height).toBeLessThan(97);
    }
  );

  test('escapes the name of the place and draws no broken numbers', () => {
    const sheet = drawSheet(createDial(malmo, 60), {
      place: '<b>Here</b>, There',
      clock: 'UTC+1 time',
      year: 2026,
      constant: 0,
      addsHour: true
    });
    expect(sheet).not.toContain('<b>');
    expect(sheet).not.toMatch(/NaN|undefined|Infinity/);
  });
});
