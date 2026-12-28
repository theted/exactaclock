import { describe, expect, test } from 'vitest';

import { getExactTime } from './exactaclock.js';
import { getSolarCoordinates, getSunPosition } from './sun.js';
import {
  correctionYear,
  createDial,
  gnomonFor,
  gnomonShadow,
  hourAngleAt,
  hourLineAngle,
  longestHalfDay,
  PLATE,
  turningDays
} from './sundial.js';

const RAD = Math.PI / 180;
const malmo = { lat: 55.605, lng: 13.0038 };

describe('hour lines against published angles', () => {
  // schoolphysics.co.uk, "Sundial": the angle from the noon line one to six
  // hours from noon, printed to a tenth of a degree.
  test.each([
    [50, [11.6, 23.8, 37.4, 53.0, 70.7, 90]],
    [51, [11.8, 24.2, 37.8, 53.4, 71.0, 90]],
    [52, [11.9, 24.5, 38.2, 53.8, 71.2, 90]],
    [53, [12.1, 24.7, 38.6, 54.1, 71.4, 90]],
    [55, [12.4, 25.3, 39.3, 54.8, 71.9, 90]]
  ])('at %i° north', (latitude, published) => {
    published.forEach((angle, i) => {
      const hourAngle = (i + 1) * 15;
      expect(Math.abs(hourLineAngle(latitude, hourAngle) - angle)).toBeLessThan(
        0.1
      );
      expect(hourLineAngle(latitude, -hourAngle)).toBeCloseTo(
        -hourLineAngle(latitude, hourAngle),
        9
      );
    });
  });

  test('are 15° apart at the pole, as on any dial facing the axis', () => {
    expect(hourLineAngle(90, 45)).toBeCloseTo(45, 9);
    expect(hourLineAngle(90, 165)).toBeCloseTo(165, 9);
  });
});

describe('the turn for the longitude', () => {
  test('puts sun noon at 12 on the zone meridian, and later to the west', () => {
    expect(hourAngleAt(12, 15, 60)).toBe(0);
    // Malmö: 2.00° west of 15° E, so the 12 line comes 8 minutes before noon.
    expect(hourAngleAt(12, malmo.lng, 60)).toBeCloseTo(-1.996, 3);
    const { noon } = createDial(malmo, 60);
    expect((noon.hour - 12) * 60).toBeCloseTo(7.98, 1);
    expect(noon.edge.x).toBeCloseTo(0, 9);
  });

  test('moves every number an hour on for summer time', () => {
    const winter = createDial(malmo, 60).hours;
    const summer = createDial(malmo, 120).hours;
    const edge = (hours, name) => hours.find(h => h.name === name).edge;
    expect(edge(summer, '14').x).toBeCloseTo(edge(winter, '13').x, 9);
  });

  test('leaves the dial symmetrical when it shows the sun’s own time', () => {
    const { hours } = createDial(malmo, 4 * malmo.lng);
    const x = name => hours.find(hour => hour.name === name).edge.x;
    expect(x('12')).toBeCloseTo(0, 9);
    expect(x('9')).toBeCloseTo(-x('15'), 9);
  });
});

// The real check: work out where the sun is, let it cast the shadow of the
// gnomon, and read the time off the plate the way a visitor would.
describe('reading the shadow', () => {
  const readDial = (dial, date) => {
    const shadow = gnomonShadow(
      dial,
      getSunPosition(date, { lat: dial.latitude, lng: dial.longitude })
    );
    const [, start, tip] = shadow;
    // How far a mark's line passes from the shadow's two ends, in mm.
    const miss = ({ from, edge }) => {
      const length = Math.hypot(edge.x - from.x, edge.y - from.y);
      const away = p =>
        Math.abs(
          (edge.x - from.x) * (p.y - from.y) -
            (edge.y - from.y) * (p.x - from.x)
        ) / length;
      return Math.max(away(start), away(tip));
    };
    // The same line serves two hours twelve apart: keep the side it falls on.
    const ahead = ({ from, edge }) =>
      (edge.x - from.x) * (tip.x - start.x) +
        (edge.y - from.y) * (tip.y - start.y) >
      0;
    return dial.marks
      .filter(ahead)
      .reduce((best, mark) => (miss(mark) < miss(best) ? mark : best)).hour;
  };

  test.each([
    ['Malmö, midsummer morning', malmo, 60, '2026-06-21T04:00Z'],
    ['Malmö, midwinter noon', malmo, 60, '2026-12-28T11:00Z'],
    ['Malmö, summer time', malmo, 120, '2026-07-15T15:00Z'],
    [
      'Tromsø, near midnight',
      { lat: 69.65, lng: 18.96 },
      60,
      '2026-06-21T22:00Z'
    ],
    ['Tokyo', { lat: 35.68, lng: 139.65 }, 540, '2026-10-10T01:00Z'],
    ['Miami', { lat: 25.76, lng: -80.19 }, -300, '2026-03-20T20:00Z'],
    ['Singapore', { lat: 1.35, lng: 103.82 }, 420, '2026-04-01T08:00Z'],
    [
      'Quito, with the sun in the north',
      { lat: -0.18, lng: -78.47 },
      -300,
      '2026-06-21T14:00Z'
    ],
    ['Sydney', { lat: -33.87, lng: 151.21 }, 600, '2026-01-20T05:00Z'],
    ['Ushuaia', { lat: -54.8, lng: -68.3 }, -300, '2026-12-21T11:00Z']
  ])('%s: shadow plus correction is the clock', (_, place, offset, iso) => {
    const date = new Date(iso);
    const { equationOfTimeMinutes } = getSolarCoordinates(date);
    // Wait until the dial itself shows a round five minutes.
    const clock = date.getTime() / 60000 + offset;
    const wait = -(clock + equationOfTimeMinutes) % 5;
    const later = new Date(date.getTime() + wait * 60000);
    const shown = readDial(createDial(place, offset), later) * 60;
    const correct = later.getTime() / 60000 + offset + equationOfTimeMinutes;
    const difference = (((shown - correct) % 1440) + 1440 + 720) % 1440;
    expect(Math.abs(difference - 720)).toBeLessThan(0.1);
  });

  test('there is none with the sun down', () => {
    const night = getSunPosition(new Date('2026-12-28T20:00Z'), malmo);
    expect(gnomonShadow(createDial(malmo, 60), night)).toBeNull();
  });
});

describe('the gnomon', () => {
  test('rises at the latitude, so that its edge points at the pole', () => {
    for (const latitude of [0, 12, 35, 55.605, -33.9, 69.6, 90]) {
      const { start, tip } = gnomonFor(latitude);
      const angle = Math.atan2(tip.z - start.z, tip.y - start.y) / RAD;
      expect(angle).toBeCloseTo(Math.abs(latitude), 9);
    }
  });

  test('stands on the plate itself where the hour lines have room', () => {
    expect(gnomonFor(55).start.z).toBe(0);
    expect(gnomonFor(5).start.z).toBeGreaterThan(15);
  });

  test('keeps its foot on the plate', () => {
    for (let latitude = -90; latitude <= 90; latitude += 5) {
      const { frame, gnomon } = createDial({ lat: latitude, lng: 0 }, 0);
      expect(gnomon.foot).toBeLessThanOrEqual(frame.top + 4);
    }
  });
});

describe('the plate', () => {
  test('holds every hour the sun is ever up, and stays inside the paper', () => {
    for (let lat = -90; lat <= 90; lat += 3) {
      const { hours, back } = createDial({ lat, lng: 13 }, 60);
      const names = hours.map(hour => hour.name);
      expect(new Set(names).size).toBe(names.length);
      expect(names).toContain('12');
      for (const { number } of hours) {
        expect(Math.abs(number.x)).toBeLessThan(PLATE.width / 2 - 3);
        expect(number.y).toBeGreaterThan(-back + 3);
        expect(number.y).toBeLessThan(PLATE.height - back - 3);
      }
    }
    // Malmö's longest day runs from 03:23 to 20:55 on the zone clock.
    expect(createDial(malmo, 60).hours.map(h => h.name)).toEqual(
      '4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20'.split(' ')
    );
    expect(createDial({ lat: 70, lng: 19 }, 60).hours).toHaveLength(24);
  });

  test('knows the longest day', () => {
    // The equator has twelve hours and a few minutes; past 66.6° there is no end.
    expect(longestHalfDay(0)).toBeCloseTo(90.9, 1);
    expect(longestHalfDay(67)).toBe(180);
  });
});

describe('the correction through the year', () => {
  test('is the clock minus the sun, turning on four days', () => {
    const year = correctionYear(2026);
    expect(year).toHaveLength(365);
    const turns = turningDays(year).map(({ date, minutes }) => [
      date.toISOString().slice(5, 10),
      Math.round(minutes)
    ]);
    // The well-known extremes of the equation of time, with the sign turned.
    expect(turns).toEqual([
      ['02-11', 14],
      ['05-14', -4],
      ['07-26', 7],
      ['11-03', -16]
    ]);
  });

  test('takes the dial to the clock for a date in between', () => {
    const now = new Date('2026-04-20T09:30:00Z');
    const { standardTime, apparentTime, adjustmentMinutes } = getExactTime(
      malmo,
      now
    );
    const dialMinutes =
      (apparentTime - standardTime) / 60000 - adjustmentMinutes;
    const { minutes } = correctionYear(2026)[109];
    expect(dialMinutes + minutes).toBeCloseTo(0, 1);
  });
});
