import { describe, expect, test } from 'vitest';

import {
  dayLength,
  dayLengthTrend,
  describeDayLength,
  endOfPolar,
  formatSpan
} from './daylight.js';

const malmo = { lat: 55.605, lng: 13.0038 };
const tromso = { lat: 69.6492, lng: 18.9553 };
const noon = date => Date.parse(`${date}T12:00Z`);
const minutes = text => {
  const [h, m, s] = text.split(':').map(Number);
  return h * 60 + m + s / 60;
};

// Published by timeanddate.com for Malmö, December 2026.
describe('the length of the day against published values', () => {
  test.each([
    ['2026-12-20', '7:02:21', -15],
    ['2026-12-21', '7:02:14', -7],
    ['2026-12-24', '7:02:41', 17],
    ['2026-12-28', '7:05:10', 49],
    ['2026-12-31', '7:08:24', 72]
  ])('Malmö, %s', (date, published, change) => {
    const trend = dayLengthTrend(noon(date), malmo);
    // Half a minute: their point in the city and their sun's radius differ a bit.
    expect(Math.abs(trend.length - minutes(published))).toBeLessThan(0.5);
    // The change from one day to the next is a matter of seconds, and so exact.
    expect(Math.abs(trend.change * 60 - change)).toBeLessThan(1.5);
  });

  test('turns at the solstice', () => {
    expect(dayLengthTrend(noon('2026-12-21'), malmo).turn).toBe('shortest');
    expect(dayLengthTrend(noon('2026-06-21'), malmo).turn).toBe('longest');
    // 7:05:10 against 7:02:14.
    const { sinceTurn } = dayLengthTrend(noon('2026-12-28'), malmo);
    expect(Math.abs(sinceTurn * 60 - 176)).toBeLessThan(3);
  });

  // Near the equator days are long around both solstices, and only one of those
  // is the longest.
  test.each([-1, 0, 0.5, 1.35])(
    'has one longest and one shortest day at most, at %f°',
    lat => {
      const place = { lat, lng: 0 };
      const days = Array.from({ length: 365 }, (_, i) => {
        const day = noon('2027-01-01') + i * 86400000;
        return dayLengthTrend(day, place);
      });
      const lengths = days.map(({ length }) => length);
      for (const [turn, extreme] of [
        ['longest', Math.max(...lengths)],
        ['shortest', Math.min(...lengths)]
      ]) {
        const named = days.filter(trend => trend.turn === turn);
        expect(named.length).toBeLessThan(2);
        for (const { length } of named) expect(length).toBe(extreme);
      }
      // Nor is any day compared with a turn that wasn't the longest or shortest.
      for (const { length, change, sinceTurn } of days) {
        if (sinceTurn === null) continue;
        const extreme = (change > 0 ? Math.min : Math.max)(...lengths);
        expect(Math.abs(length - sinceTurn - extreme)).toBeLessThan(0.02);
      }
    }
  );

  // timeanddate.com for Tromsø: first sunrise 15 January 2027, first sunset
  // after the midnight sun 26 July 2026.
  test('knows when a polar night and a midnight sun end', () => {
    const iso = day => new Date(day).toISOString().slice(0, 10);
    expect(iso(endOfPolar(noon('2026-12-28'), tromso))).toBe('2027-01-15');
    expect(iso(endOfPolar(noon('2026-06-20'), tromso))).toBe('2026-07-26');
    expect(endOfPolar(noon('2026-12-28'), malmo)).toBeNull();
  });
});

describe('the length of the day in words', () => {
  const say = (date, place) => describeDayLength(noon(date), place);

  test('says that the light is coming back', () => {
    expect(say('2026-12-28', malmo)).toMatch(
      /^7 h 5 min of daylight, 4[89] s more than the day before and 2 min 5\d s more than on the shortest day\.$/
    );
    expect(say('2026-12-21', malmo)).toBe(
      '7 h 2 min of daylight, the shortest day of the year.'
    );
  });

  test('says that it is going, south of the equator in December', () => {
    expect(say('2026-12-28', { lat: -33.87, lng: 151.21 })).toMatch(
      /^14 h 2\d min of daylight, 1\d s less than the day before and 1 min \d s less than on the longest day\.$/
    );
  });

  test('gives the date the sun comes back, or sets', () => {
    expect(say('2026-12-28', tromso)).toMatch(/^It is back on .*15.*\.$/);
    expect(say('2026-06-20', tromso)).toMatch(/^It next sets on .*26.*\.$/);
    expect(say('2027-01-15', tromso)).toMatch(
      /the first after the polar night/
    );
  });

  test('has something to say at every latitude, all year', () => {
    for (let lat = -90; lat <= 90; lat += 7.5) {
      for (let i = 0; i < 366; i += 11) {
        const day = noon('2026-01-01') + i * 86400000;
        expect(describeDayLength(day, { lat, lng: 0 })).not.toMatch(
          /NaN|undefined|null|Invalid/
        );
        expect(dayLength(day, { lat, lng: 0 })).toBeGreaterThanOrEqual(0);
      }
    }
  });

  test('writes spans with seconds only while they are short', () => {
    expect(formatSpan(425.2)).toBe('7 h 5 min');
    expect(formatSpan(120)).toBe('2 h');
    expect(formatSpan(59.7)).toBe('1 h');
    expect(formatSpan(37.4)).toBe('37 min');
    expect(formatSpan(2.94)).toBe('2 min 56 s');
  });
});
