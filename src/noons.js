// One clock, many noons: when the sun is highest at each place, read off that
// place's zone clock. Pure data and layout; places-view.js draws it.

import { getTimezone } from './exactaclock.js';
import { formatClock } from './format.js';
import { getSunEvents } from './sun.js';

const MS_PER_MINUTE = 60 * 1000;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;

// `day` is 12:00 UTC of the calendar day being shown. The result is a wall-clock
// instant: its UTC fields read as the zone clock does.
export const zoneNoon = (day, coordinates) => {
  const { offset } = getTimezone(coordinates);
  const { noon } = getSunEvents(day, coordinates);
  return new Date(noon.getTime() + offset * MS_PER_HOUR);
};

export const withNoons = (day, places) =>
  places.map(place => ({ ...place, noon: zoneNoon(day, place) }));

export const byNoon = places => [...places].sort((a, b) => a.noon - b.noon);

export const formatNoon = noon => formatClock(noon, { seconds: false });

/**
 * The ruler of one zone: east edge first (noon comes early there), west edge
 * last, with each place of that zone at its fraction of the way across.
 */
export const zoneRuler = (day, coordinates, places) => {
  const zone = getTimezone(coordinates);
  // An edge meridian belongs to two zones: read it on this one's clock.
  const east = getSunEvents(day, { lat: 0, lng: zone.east }).noon;
  const start = new Date(east.getTime() + zone.offset * MS_PER_HOUR);
  // The half zones by the date line share a clock time at both ends of the
  // world, so the far edge is measured from the near one.
  const end = new Date(
    start.getTime() + (zone.east - zone.west) * 4 * MS_PER_MINUTE
  );
  const fraction = instant => (instant - start) / (end - start);
  const inZone = places.filter(
    place => getTimezone(place).offset === zone.offset
  );
  return {
    zone,
    start,
    end,
    fraction,
    places: byNoon(withNoons(day, inZone)).map(place => ({
      ...place,
      at: fraction(place.noon)
    }))
  };
};

// How far apart two noons are, in words.
export const describeGap = (noon, other) => {
  const minutes = Math.round((other - noon) / MS_PER_MINUTE);
  if (minutes === 0) return 'at the same minute';
  return `${Math.abs(minutes)} min ${minutes < 0 ? 'earlier' : 'later'}`;
};

// The chosen place against the two ends of its zone's places.
export const describeNoon = (name, noon, places) => {
  const where = name ? `In ${name}` : 'At your pin';
  const first = `${where} the sun is highest at ${formatNoon(noon)}.`;
  const others = [places[0], places.at(-1)].filter(
    (place, i, ends) =>
      place && place.label !== name && ends.indexOf(place) === i
  );
  if (others.length === 0) return first;
  const gaps = others.map(
    place => `in ${place.label} ${describeGap(noon, place.noon)}`
  );
  return `${first} On the same clock it gets there ${gaps.join(' and ')}.`;
};

/**
 * Horizontal ruler: labels fill rows upwards from the axis, each hanging left
 * or right of its own leader line. A label in one row never lies across the
 * leader of a label still to be placed higher up, so leaders cross no text.
 * `items` are sorted by `x`; returns `{ left, row }` for each.
 */
export const stackLabels = (items, width, gap = 6) => {
  const spots = [];
  let waiting = items.map((_, i) => i);

  for (let row = 0; waiting.length; row += 1) {
    let end = -Infinity;
    waiting.forEach(i => {
      const { x, size } = items[i];
      const left = [x - size, x].find(
        start =>
          start >= 0 &&
          start + size <= width &&
          start >= end + gap &&
          waiting.every(
            j =>
              j === i ||
              spots[j] ||
              items[j].x < start - 1 ||
              items[j].x > start + size + 1
          )
      );
      if (left === undefined) return;
      spots[i] = { left, row };
      end = left + size;
    });
    // Too crowded against an edge for any clean spot: take one regardless.
    if (waiting.every(i => !spots[i])) {
      const { x, size } = items[waiting[0]];
      spots[waiting[0]] = {
        left: Math.max(0, Math.min(width - size, x)),
        row
      };
    }
    waiting = waiting.filter(i => !spots[i]);
  }
  return spots;
};

/**
 * Vertical ruler: every label gets its own line, as close to its true place as
 * the others allow. `targets` are sorted; returns positions at least
 * `spacing` apart, inside [0, length].
 */
export const spreadLabels = (targets, spacing, length) => {
  // Merge overlapping neighbours into blocks centred on their mean target.
  const blocks = [];
  const top = block =>
    Math.max(
      0,
      Math.min(length - (block.count - 1) * spacing, block.sum / block.count)
    );
  targets.forEach((target, i) => {
    let block = { first: i, count: 1, sum: target };
    while (blocks.length) {
      const before = blocks.at(-1);
      if (top(before) + before.count * spacing <= top(block)) break;
      blocks.pop();
      block = {
        first: before.first,
        count: before.count + block.count,
        sum: before.sum + block.sum - block.count * before.count * spacing
      };
    }
    blocks.push(block);
  });
  return blocks.flatMap(block =>
    Array.from({ length: block.count }, (_, i) => top(block) + i * spacing)
  );
};
