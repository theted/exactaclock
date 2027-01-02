import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, test } from 'vitest';

import { getExactTime } from './exactaclock.js';
import { formatDuration } from './format.js';
import { sumTerms } from './sum.js';
import {
  describeDeviceClock,
  describeDifference,
  parseCoordinates,
  renderClock,
  renderPosition
} from './view.js';

describe('describeDifference', () => {
  test('east of the meridian the sun runs ahead', () => {
    const result = getExactTime({ lat: 59.3293, lng: 18.0686 });
    // Longitude alone: the time of year has its own test below.
    expect(describeDifference({ ...result, equationOfTimeMinutes: 0 })).toEqual(
      {
        amount: '12 min 16 s',
        direction: 'ahead of UTC+1 clocks',
        detail:
          'You’re 174 km east of the 15° E meridian, which puts the sun 12 min 16 s ahead.'
      }
    );
  });

  test('west of the meridian the sun runs behind', () => {
    const { amount, direction, detail } = describeDifference({
      ...getExactTime({ lat: 0, lng: -3.75 }),
      equationOfTimeMinutes: 0
    });
    expect(amount).toBe('15 min');
    expect(direction).toBe('behind UTC+0 clocks');
    expect(detail).toMatch(/west of the 0° meridian/);
  });

  test('on the meridian the two agree', () => {
    const result = getExactTime({ lat: 35, lng: 135 });
    expect(describeDifference({ ...result, equationOfTimeMinutes: 0 })).toEqual(
      {
        amount: 'In step',
        direction: 'with UTC+9 clocks',
        detail:
          'You’re right on the 135° E meridian, so where you stand adds nothing.'
      }
    );
  });
});

describe('describeDifference and the big clock', () => {
  test('gives the same seconds as the sum further down', () => {
    for (let hour = 0; hour < 24 * 30; hour += 7) {
      const result = getExactTime(
        { lat: 51.4779, lng: -0.0015 + hour / 90 },
        new Date(Date.UTC(2026, 11, 28, hour))
      );
      const { season, total } = sumTerms(result);
      const { amount, detail } = describeDifference(result);
      if (total) expect(amount).toBe(formatDuration(total / 60));
      if (season)
        expect(detail).toContain(`runs ${formatDuration(season / 60)} `);
    }
  });

  // Stockholm in February: 12 min east of its meridian, but the sun is 14 min
  // late, so the apparent time on screen is behind the zone clock.
  test('agrees with the apparent time about which way the sun is out', () => {
    const result = getExactTime(
      { lat: 59.3293, lng: 18.0686 },
      new Date('2025-02-11T11:00:00Z')
    );
    expect(result.apparentTime < result.standardTime).toBe(true);
    expect(describeDifference(result)).toMatchObject({
      amount: '1 min 57 s',
      direction: 'behind UTC+1 clocks'
    });
  });
});

describe('parseCoordinates', () => {
  test('accepts an in-range pair', () => {
    expect(parseCoordinates('59.33', '-18.5')).toEqual({
      coordinates: { lat: 59.33, lng: -18.5 }
    });
  });

  test('names the first field that is out of range or empty', () => {
    expect(parseCoordinates('91', '0')).toMatchObject({ field: 'latInput' });
    expect(parseCoordinates('', '0')).toMatchObject({ field: 'latInput' });
    expect(parseCoordinates('0', '-180.5')).toMatchObject({
      field: 'lngInput',
      error: 'Longitude must be between -180 and 180.'
    });
  });
});

describe('a clock left open for days', () => {
  const stockholm = { lat: 59.3293, lng: 18.0686 };
  const text = id => document.getElementById(id).textContent;

  beforeEach(() => {
    const page = new DOMParser().parseFromString(
      readFileSync('index.html', 'utf8'),
      'text/html'
    );
    document.body.replaceChildren(...page.body.children);
  });

  test('moves solar noon and the verdict on with the calendar', () => {
    const then = getExactTime(stockholm, new Date('2025-02-11T11:00:00Z'));
    const later = getExactTime(stockholm, new Date('2025-11-03T11:00:00Z'));
    renderPosition(then);
    renderClock(then);
    const stale = [text('solarNoon'), text('diffAmount')];

    renderClock(later);
    expect(text('solarNoon')).not.toBe(stale[0]);
    expect(text('diffAmount')).not.toBe(stale[1]);
  });
});

describe('describeDeviceClock', () => {
  const summer = getExactTime(
    { lat: 59.3293, lng: 18.0686 },
    new Date('2025-07-01T10:00:00Z')
  );

  test('says nothing when the device keeps the zone clock', () => {
    expect(describeDeviceClock(summer, 60)).toBe('');
  });

  test('measures the sun against daylight saving time', () => {
    // 1 h 12 min of longitude, about 4 min late for the season, against +02:00.
    expect(describeDeviceClock(summer, 120)).toMatch(
      /UTC\+02:00.*sun is 51 min \d+ s behind/
    );
  });

  // Tonga's sun is most of a day behind UTC, and its clocks are 13 hours ahead.
  test('compares by the time of day where the date line bends', () => {
    const at = new Date('2027-01-02T00:00:00Z');
    const tonga = getExactTime({ lat: -21.13, lng: -175.2 }, at);
    expect(describeDeviceClock(tonga, 780)).toMatch(
      /UTC\+13:00.*sun is 44 min \d+ s behind/
    );
    // Samoa's clocks read the same as those of its zone, a day later.
    const samoa = getExactTime({ lat: -13.83, lng: -171.77 }, at);
    expect(describeDeviceClock(samoa, 780)).toBe('');
  });
});
