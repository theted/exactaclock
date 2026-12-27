import { describe, expect, test } from 'vitest';

import { PLACE_GROUPS, PRESET_LOCATIONS } from './constants.js';
import { getNearestCity, getTimezone } from './exactaclock.js';

// Hours east of UTC that the IANA zone keeps on the given day.
const realOffset = (timeZone, date) => {
  const name = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    timeZoneName: 'longOffset'
  })
    .formatToParts(date)
    .find(part => part.type === 'timeZoneName').value;
  const [, sign = '+', hours = 0, minutes = 0] =
    name.match(/GMT([+-])(\d\d):(\d\d)/) ?? [];
  return (sign === '-' ? -1 : 1) * (Number(hours) + Number(minutes) / 60);
};

describe('the places on offer', () => {
  test.each(PRESET_LOCATIONS.map(place => [place.label, place]))(
    '%s: its 15° zone is its real standard time',
    (_, place) => {
      // Midwinter in its own hemisphere, when no daylight saving is in force.
      const winter = new Date(
        place.lat < 0 ? '2026-07-15T12:00Z' : '2026-01-15T12:00Z'
      );
      expect(getTimezone(place).offset).toBe(
        realOffset(place.timeZone, winter)
      );
    }
  );

  test('names a picked city as itself', () => {
    for (const place of PRESET_LOCATIONS) {
      if (place.label === 'Null Island') continue;
      expect(getNearestCity(place)).toMatchObject({
        name: place.label,
        distanceKm: 0
      });
    }
  });

  test('holds each place once, southern Sweden first', () => {
    const labels = PRESET_LOCATIONS.map(place => place.label);
    expect(new Set(labels).size).toBe(33);
    expect(labels).toHaveLength(33);
    expect(PLACE_GROUPS[0].label).toBe('Southern Sweden');
  });
});
