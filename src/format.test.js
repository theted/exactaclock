import { describe, expect, test } from 'vitest';

import {
  formatAdjustment,
  formatClock,
  formatCoordinates,
  formatDistance,
  formatDuration,
  formatLatitude,
  formatLongitude,
  formatOffset,
  formatPlace,
  keepUnits
} from './format.js';

describe('clock and coordinates', () => {
  test('formats clock times from UTC fields', () => {
    expect(formatClock(new Date('2024-01-01T09:05:03Z'))).toBe('09:05:03');
    expect(
      formatClock(new Date('2024-01-01T09:05:03Z'), { seconds: false })
    ).toBe('09:05');
  });

  test('formats coordinates with hemispheres', () => {
    expect(formatCoordinates({ lat: -33.8688, lng: 151.2093 })).toBe(
      '33.8688° S, 151.2093° E'
    );
  });

  test('labels meridians, without a hemisphere on 0° and 180°', () => {
    expect(formatLongitude(15)).toBe('15° E');
    expect(formatLongitude(-7.5)).toBe('7.5° W');
    expect(formatLongitude(0)).toBe('0°');
    expect(formatLongitude(-180)).toBe('180°');
  });
});

describe('offsets', () => {
  test('rounds to the minute by default', () => {
    expect(formatOffset(90)).toBe('+01:30');
    expect(formatOffset(-45)).toBe('-00:45');
    expect(formatOffset(72.9)).toBe('+01:13');
  });

  test('can include seconds', () => {
    expect(formatOffset(72.2744, { seconds: true })).toBe('+01:12:16');
    expect(formatOffset(-0.5, { seconds: true })).toBe('-00:00:30');
  });
});

describe('differences', () => {
  test('formats an unsigned duration', () => {
    expect(formatDuration(12.5)).toBe('12 min 30 s');
    expect(formatDuration(-2)).toBe('2 min');
    expect(formatDuration(0.25)).toBe('15 s');
    expect(formatDuration(0)).toBe('0 s');
  });

  test('describes the adjustment in words', () => {
    expect(formatAdjustment(0)).toBe('Exactly on the central meridian');
    expect(formatAdjustment(12.5)).toBe('12 min 30 s ahead');
    expect(formatAdjustment(-2)).toBe('2 min behind');
    expect(formatAdjustment(0.5)).toBe('30 s ahead');
  });
});

describe('places', () => {
  test('formats distances', () => {
    expect(formatDistance(3.14)).toBe('3.1 km');
    expect(formatDistance(173.6)).toBe('174 km');
  });

  test('names a nearby city outright, and a far one with a distance', () => {
    const city = { name: 'Oslo', country: 'Norway' };
    expect(formatPlace({ ...city, distanceKm: 4 })).toBe('Oslo, Norway');
    expect(formatPlace({ ...city, distanceKm: 120 })).toBe(
      '120 km from Oslo, Norway'
    );
  });
});

describe('prose', () => {
  test('writes a latitude to a tenth of a degree', () => {
    expect([55.605, -33.9, 0].map(formatLatitude)).toEqual([
      '55.6° N',
      '33.9° S',
      '0.0°'
    ]);
  });

  test('keeps numbers with their units, and nothing else', () => {
    expect(keepUnits('7 h 5 min, 16 km from 3 hills in 2 minutes')).toBe(
      '7\u00a0h\u00a05\u00a0min, 16\u00a0km from 3 hills in 2 minutes'
    );
    expect(keepUnits('tilt − 2 min 24 s, orbit + 52 s')).toBe(
      'tilt −\u00a02\u00a0min\u00a024\u00a0s, orbit +\u00a052\u00a0s'
    );
  });
});
