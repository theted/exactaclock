import { describe, expect, test } from 'vitest';

import {
  getEquationOfTimeParts,
  getSolarCoordinates,
  getSunAltitude,
  getSunEvents,
  getSunPosition
} from './sun.js';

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

describe('getSunPosition', () => {
  // The worked example of NREL's Solar Position Algorithm (Reda and Andreas,
  // TP-560-34302): Golden, Colorado, 17 October 2003, 12:30:30 MST. Elevation
  // 39.872° before refraction, azimuth 194.340°.
  test('matches the published altitude and azimuth', () => {
    const { altitude, azimuth } = getSunPosition(
      new Date('2003-10-17T19:30:30Z'),
      { lat: 39.742476, lng: -105.1786 }
    );
    expect(altitude).toBeCloseTo(39.872, 1);
    expect(Math.abs(altitude - 39.872)).toBeLessThan(0.02);
    expect(Math.abs(azimuth - 194.34)).toBeLessThan(0.02);
  });

  // timeanddate.com for Malmö, 28 December 2026: rises at 133°, sets at 227°.
  test('puts sunrise in the south-east and sunset in the south-west', () => {
    const malmo = { lat: 55.605, lng: 13.0038 };
    const { sunrise, noon, sunset } = getSunEvents(
      Date.parse('2026-12-28T12:00Z'),
      malmo
    );
    const azimuth = date => getSunPosition(date, malmo).azimuth;
    expect(Math.abs(azimuth(sunrise) - 133)).toBeLessThan(0.6);
    expect(azimuth(noon)).toBeCloseTo(180, 1);
    expect(Math.abs(azimuth(sunset) - 227)).toBeLessThan(0.6);
  });
});

describe('getEquationOfTimeParts', () => {
  test('tilt and orbit add up to the equation of time, all year', () => {
    let worst = 0;
    for (let day = 0; day < 365 * 12; day += 3) {
      const date = new Date(Date.UTC(2020, 0, 1 + day, 12));
      const { tiltMinutes, orbitMinutes } = getEquationOfTimeParts(date);
      const whole = getSolarCoordinates(date).equationOfTimeMinutes;
      worst = Math.max(worst, Math.abs(tiltMinutes + orbitMinutes - whole));
    }
    expect(worst * 60).toBeLessThan(3);
  });

  test('gives each cause its textbook size and rhythm', () => {
    const year = Array.from({ length: 365 }, (_, day) =>
      getEquationOfTimeParts(new Date(Date.UTC(2026, 0, 1 + day, 12)))
    );
    const peak = key => Math.max(...year.map(parts => Math.abs(parts[key])));
    const turns = key =>
      year.filter(
        (parts, i) => i && Math.sign(parts[key]) !== Math.sign(year[i - 1][key])
      ).length;
    // Tilt: about ±10 min, twice a year. Orbit: about ±7.7 min, once.
    expect(peak('tiltMinutes')).toBeCloseTo(9.9, 0);
    expect(peak('orbitMinutes')).toBeCloseTo(7.7, 0);
    expect(turns('tiltMinutes')).toBe(4);
    expect(turns('orbitMinutes')).toBe(2);
  });
});
