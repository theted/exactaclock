import { describe, expect, test } from 'vitest';

import { PRESET_LOCATIONS } from './constants.js';
import {
  byNoon,
  describeNoon,
  spreadLabels,
  withNoons,
  zoneNoon,
  zoneRuler
} from './noons.js';

const day = Date.parse('2026-12-27T12:00Z');
const place = label => PRESET_LOCATIONS.find(p => p.label === label);

describe('noons', () => {
  test('reaches Visby before Göteborg, on the same clock', () => {
    const gap =
      zoneNoon(day, place('Göteborg')) - zoneNoon(day, place('Visby'));
    // 6.32° of longitude, at 4 min a degree.
    expect(gap / 60000).toBeCloseTo(25.3, 0);
  });

  test('runs a zone ruler from the east edge to the west edge', () => {
    const ruler = zoneRuler(day, place('Lund'), PRESET_LOCATIONS);
    expect(ruler.end - ruler.start).toBe(60 * 60000);
    expect(ruler.places.map(p => p.label)).not.toContain('London');
    expect(ruler.places.at(0).label).toBe('Kiruna');
    expect(ruler.places.at(-1).label).toBe('Hamburg');
    for (const p of ruler.places) {
      expect(p.at).toBeGreaterThan(0);
      expect(p.at).toBeLessThan(1);
    }
  });

  test('keeps a half zone by the date line half as long', () => {
    const ruler = zoneRuler(day, { lat: 0, lng: 179 }, PRESET_LOCATIONS);
    expect(ruler.end - ruler.start).toBe(30 * 60000);
    expect(ruler.places).toEqual([]);
  });

  test('sorts by the time the sun gets there', () => {
    const sorted = byNoon(withNoons(day, [place('Lund'), place('Visby')]));
    expect(sorted.map(p => p.label)).toEqual(['Visby', 'Lund']);
  });

  test('compares the chosen place with the ends of its zone', () => {
    const { places } = zoneRuler(day, place('Lund'), [
      place('Visby'),
      place('Lund'),
      place('Göteborg')
    ]);
    expect(describeNoon('Lund', places[1].noon, places)).toMatch(
      /^In Lund the sun is highest at 12:0\d\. On the same clock it gets there in Visby 20 min earlier and in Göteborg 5 min later\.$/
    );
  });
});

test('puts you on an island, but in a town', () => {
  const { places } = zoneRuler(day, place('London'), PRESET_LOCATIONS);
  const london = places.find(({ label }) => label === 'London');
  expect(describeNoon('London', london.noon, places)).toMatch(
    /^In London .* on Null Island 1 min earlier and in Dublin 2\d min later\.$/
  );
  const island = places.find(({ label }) => label === 'Null Island');
  expect(describeNoon('Null Island', island.noon, places)).toMatch(
    /^On Null Island the sun is highest/
  );
});

describe('label layout', () => {
  test('spreads labels apart and keeps their order', () => {
    const spread = spreadLabels([0, 1, 2, 200, 201, 398, 399, 400], 20, 400);
    spread.slice(1).forEach((y, i) => {
      expect(y - spread[i]).toBeGreaterThanOrEqual(20 - 1e-9);
    });
    expect(spread[0]).toBe(0);
    expect(spread.at(-1)).toBeLessThanOrEqual(400);
  });

  test('leaves roomy labels where they are', () => {
    expect(spreadLabels([10, 100, 300], 20, 400)).toEqual([10, 100, 300]);
  });
});
