import { describe, expect, test } from 'vitest';

import { getSolarCoordinates, getSunAltitude, getSunEvents } from './sun.js';

const MINUTE = 60 * 1000;
const near = (actual, iso) =>
  expect(Math.abs(actual - new Date(iso)) / MINUTE).toBeLessThan(1);

describe('getSolarCoordinates', () => {
  // Meeus, Astronomical Algorithms, example 25.a: declination −7° 47′ 06″.
  test('matches the published declination for 13 October 1992', () => {
    const { declination } = getSolarCoordinates(
      new Date('1992-10-13T00:00:00Z')
    );
    expect(declination).toBeCloseTo(-7.785, 2);
  });
});

// Reference values: US Naval Observatory, "Sun and Moon data for one day".
describe('getSunEvents against the US Naval Observatory', () => {
  test.each([
    [
      'London, June solstice',
      { lat: 51.5074, lng: -0.1278 },
      '2024-06-21T12:00Z',
      ['2024-06-21T03:43Z', '2024-06-21T12:02Z', '2024-06-21T20:22Z']
    ],
    [
      'Sydney, December solstice',
      { lat: -33.8688, lng: 151.2093 },
      '2024-12-21T12:00Z',
      ['2024-12-20T18:41Z', '2024-12-21T01:53Z', '2024-12-21T09:06Z']
    ],
    [
      'Stockholm, November',
      { lat: 59.3293, lng: 18.0686 },
      '2025-11-03T12:00Z',
      ['2025-11-03T06:12Z', '2025-11-03T10:31Z', '2025-11-03T14:49Z']
    ],
    [
      'New York, February',
      { lat: 40.7128, lng: -74.006 },
      '2025-02-11T12:00Z',
      ['2025-02-11T11:55Z', '2025-02-11T17:10Z', '2025-02-11T22:26Z']
    ]
  ])('%s', (_, place, day, [sunrise, noon, sunset]) => {
    const events = getSunEvents(Date.parse(day), place);
    near(events.sunrise, sunrise);
    near(events.noon, noon);
    near(events.sunset, sunset);
    expect(events.polar).toBeNull();
  });

  test('knows when the sun never sets or never rises', () => {
    const tromso = { lat: 69.6492, lng: 18.9553 };
    expect(getSunEvents(Date.parse('2025-06-21T12:00Z'), tromso)).toMatchObject(
      { polar: 'day', sunrise: null, sunset: null }
    );
    expect(getSunEvents(Date.parse('2025-12-21T12:00Z'), tromso)).toMatchObject(
      { polar: 'night', sunrise: null, sunset: null }
    );
  });

  test('copes with the poles and the date line', () => {
    for (const place of [
      { lat: 90, lng: 0 },
      { lat: -90, lng: 180 },
      { lat: 0, lng: -180 }
    ]) {
      const events = getSunEvents(Date.parse('2025-12-31T12:00Z'), place);
      expect(Number.isFinite(events.noon.getTime())).toBe(true);
      expect(Number.isFinite(events.noonAltitude)).toBe(true);
    }
  });
});

describe('getSunAltitude', () => {
  test('is close to 90° with the sun overhead', () => {
    const { noon } = getSunEvents(Date.parse('2025-03-20T12:00Z'), {
      lat: 0,
      lng: 0
    });
    expect(getSunAltitude(noon, { lat: 0, lng: 0 })).toBeGreaterThan(89.5);
  });
});
