// The sum behind the clock, and the three drawings under "How it works".

import { MINUTES_PER_DEGREE } from './constants.js';
import { daysInYear } from './date.js';
import { formatClock, formatLongitude, keepUnits } from './format.js';
import { barGeometry, clockFaces, formatTerm, sumTerms } from './sum.js';
import { getEquationOfTimeParts } from './sun.js';

const $ = id => document.getElementById(id);

const setText = (id, value) => {
  const node = $(id);
  if (node.textContent !== value) node.textContent = value;
};

/* ── The sum ────────────────────────────────────────────────────────── */

const setBar = (id, from, to) => {
  const { left, width } = barGeometry(from, to);
  const style = $(id).style;
  style.setProperty('--left', `${left}%`);
  style.setProperty('--width', `${width}%`);
  // Where the running total stands after this step.
  style.setProperty('--end', `${to < from ? left : left + width}%`);
};

export const renderSum = result => {
  const { place, season, total } = sumTerms(result);
  const { timezone, coordinates } = result;
  const { zone, sun } = clockFaces(result);
  setText('sumZone', formatClock(zone));
  setText('sumZoneName', `Clocks in ${timezone.name}`);
  setText('sumPlace', formatTerm(place));
  setText('sumSeason', formatTerm(season));
  setText('sumSun', formatClock(sun));

  const degrees = coordinates.lng - timezone.center;
  const side = degrees > 0 ? 'east' : 'west';
  setText(
    'sumPlaceWhy',
    Math.abs(degrees) < 0.005
      ? `On the ${formatLongitude(timezone.center)} meridian itself`
      : `${Math.abs(degrees).toFixed(2)}° ${side} of ${formatLongitude(timezone.center)}, at 4 min a degree`
  );
  setText(
    'sumSeasonWhy',
    season === 0
      ? 'The sun is keeping even pace today'
      : `The sun itself is running ${season > 0 ? 'early' : 'late'}`
  );

  setBar('barZone', 0, 0);
  setBar('barPlace', 0, place);
  setBar('barSeason', place, total);
  setBar('barSun', 0, total);
};

/* ── A turning Earth ────────────────────────────────────────────────── */

const point = (cx, cy, radius, degrees) => {
  const angle = (degrees * Math.PI) / 180;
  return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)].map(
    value => Number(value.toFixed(1))
  );
};

// Seen from above the North Pole with the sun to the left, the Earth turns
// anticlockwise, and a meridian points at the sun at its noon.
export const earthDrawing = sunHours => {
  const [cx, cy, r] = [190, 110, 82];
  const angle = 180 - (sunHours - 12) * 15;
  const spokes = Array.from({ length: 24 }, (_, i) => {
    const [x, y] = point(cx, cy, r, i * 15);
    return `<line class="draw__faint" x1="${cx}" y1="${cy}" x2="${x}" y2="${y}"/>`;
  }).join('');
  const [ax, ay] = point(cx, cy, r, angle);
  const [bx, by] = point(cx, cy, r, angle - 15);
  const [lx, ly] = point(cx, cy, r + 16, angle);
  const rays = [72, 110, 148]
    .map(
      y => `<path class="draw__ray" d="M8 ${y}H56m-7-5l7 5l-7 5" fill="none"/>`
    )
    .join('');
  return (
    rays +
    `<circle class="draw__line" cx="${cx}" cy="${cy}" r="${r}"/>` +
    spokes +
    `<path class="draw__wedge" d="M${cx} ${cy}L${ax} ${ay}A${r} ${r} 0 0 0 ${bx} ${by}Z"/>` +
    `<line class="draw__sun-line" x1="${cx}" y1="${cy}" x2="${ax}" y2="${ay}"/>` +
    `<circle class="draw__sun" cx="${ax}" cy="${ay}" r="5"/>` +
    `<text x="${lx}" y="${ly + 4}" text-anchor="${lx < cx - 8 ? 'end' : lx > cx + 8 ? 'start' : 'middle'}">you</text>` +
    `<text x="8" y="178">sunlight</text>` +
    `<text x="312" y="212" text-anchor="end">15° is one hour</text>`
  );
};

/* ── A zone, its middle and its edges ───────────────────────────────── */

// Where the average sun is highest at which clock time: the edges and the middle
// line. The date line cuts the zones at ±12 h in half, so there the middle line
// is an edge too, and one of the 30-minute edges doesn't exist.
export const zoneMarks = ({ west, center, east }) =>
  [...new Set([west, center, east])].map(lng => ({
    lng,
    isMiddle: lng === center,
    noon: formatClock(
      new Date((12 * 60 + (center - lng) * MINUTES_PER_DEGREE) * 60000),
      { seconds: false }
    )
  }));

const DRAWN_ZONE = { middle: 160, perDegree: 16, top: 52, bottom: 160 };

export const zoneDrawing = ({ timezone, adjustmentRatio }) => {
  const { middle, perDegree, top, bottom } = DRAWN_ZONE;
  const x = lng => middle + (lng - timezone.center) * perDegree;
  const [left, right] = [x(timezone.west), x(timezone.east)];
  const you = middle + adjustmentRatio * 7.5 * perDegree;
  const marks = zoneMarks(timezone)
    .map(
      ({ lng, noon, isMiddle }) =>
        `<line class="${isMiddle ? 'draw__sun-line' : 'draw__dash'}" x1="${x(lng)}" y1="${top}" x2="${x(lng)}" y2="${bottom}"/>` +
        `<circle class="draw__sun" cx="${x(lng)}" cy="38" r="7"/>` +
        `<text x="${x(lng)}" y="18" text-anchor="middle">${noon}</text>` +
        `<text x="${x(lng)}" y="178" text-anchor="middle">${formatLongitude(lng)}</text>`
    )
    .join('');
  const isHalf = right - left < 15 * perDegree;
  const beyond = left === middle ? middle - 14 : middle + 14;
  const dateLine = isHalf
    ? `<text x="${beyond}" y="102" text-anchor="${left === middle ? 'end' : 'start'}">the date line</text>` +
      `<text x="${beyond}" y="120" text-anchor="${left === middle ? 'end' : 'start'}">ends this zone</text>`
    : '';
  // On the side away from the middle line, unless that is over the date line.
  const isWest = you < middle || (isHalf && right === middle);
  return (
    `<rect class="draw__wedge" x="${left}" y="${top}" width="${right - left}" height="${bottom - top}"/>` +
    marks +
    dateLine +
    `<line class="draw__line" x1="${middle}" y1="112" x2="${you}" y2="112"/>` +
    `<circle class="draw__you" cx="${you}" cy="112" r="6"/>` +
    `<text x="${isWest ? you - 12 : you + 12}" y="116" text-anchor="${isWest ? 'end' : 'start'}">you</text>` +
    `<text x="160" y="212" text-anchor="middle">when the average sun is highest</text>`
  );
};

// The same in words, for whoever can't see it.
export const zoneLabel = timezone => {
  const marks = zoneMarks(timezone).map(
    ({ lng, noon }) => `${noon} at ${formatLongitude(lng)}`
  );
  const kind =
    marks.length < 3
      ? 'Half a time zone, cut by the date line'
      : 'A 15° time zone';
  return `${kind}. The average sun is highest at ${marks.join(', ')}.`;
};

/* ── Two waves ──────────────────────────────────────────────────────── */

const WAVE = { left: 8, right: 312, middle: 100, perMinute: 4.6 };

export const waveDrawing = day => {
  const year = new Date(day).getUTCFullYear();
  const days = daysInYear(year);
  const start = Date.UTC(year, 0, 1, 12);
  const x = index =>
    WAVE.left + (index / (days - 1)) * (WAVE.right - WAVE.left);
  const y = minutes => WAVE.middle - minutes * WAVE.perMinute;
  const parts = Array.from({ length: days }, (_, i) =>
    getEquationOfTimeParts(new Date(start + i * 86400000))
  );
  const path = (className, value) =>
    `<path class="${className}" d="${parts
      .map(
        (p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(value(p)).toFixed(1)}`
      )
      .join('')}"/>`;
  const today = Math.round((day - start) / 86400000);
  const now = parts[today];
  const months = 'JFMAMJJASOND'
    .split('')
    .map(
      (letter, month) =>
        `<text x="${x((Date.UTC(year, month, 15) - Date.UTC(year, 0, 1)) / 86400000)}" y="197" text-anchor="middle">${letter}</text>`
    )
    .join('');
  const key = (at, className, name) =>
    `<line class="${className}" x1="${at}" y1="214" x2="${at + 24}" y2="214"/><text x="${at + 30}" y="218">${name}</text>`;
  return (
    `<line class="draw__faint" x1="${WAVE.left}" y1="${WAVE.middle}" x2="${WAVE.right}" y2="${WAVE.middle}"/>` +
    `<text x="${WAVE.left}" y="${y(15)}">+15 min, early</text>` +
    // Right of February, where the wave is at its lowest.
    `<text x="${x(75)}" y="${y(-15) + 4}">−15, late</text>` +
    path('draw__dash', p => p.tiltMinutes) +
    path('draw__dots', p => p.orbitMinutes) +
    path('draw__line draw__line--heavy', p => p.tiltMinutes + p.orbitMinutes) +
    `<line class="draw__sun-line" x1="${x(today)}" y1="24" x2="${x(today)}" y2="176"/>` +
    `<circle class="draw__sun" cx="${x(today)}" cy="${y(now.tiltMinutes + now.orbitMinutes)}" r="6"/>` +
    months +
    key(8, 'draw__dash', 'tilt') +
    key(96, 'draw__dots', 'orbit') +
    key(200, 'draw__line draw__line--heavy', 'both')
  );
};

/* ── Redrawing ──────────────────────────────────────────────────────── */

export const createDrawings = () => {
  const drawn = {};
  const draw = (id, key, build) => {
    if (drawn[id] === key) return false;
    drawn[id] = key;
    $(id).innerHTML = build();
    return true;
  };

  return ({ result, day }) => {
    const { apparentTime, timezone, adjustmentRatio } = result;
    const hours =
      apparentTime.getUTCHours() + apparentTime.getUTCMinutes() / 60;
    draw('drawEarth', hours, () => earthDrawing(hours));
    draw('drawZone', `${timezone.offset}|${adjustmentRatio.toFixed(3)}`, () => {
      $('drawZone').setAttribute('aria-label', zoneLabel(timezone));
      return zoneDrawing(result);
    });
    if (draw('drawWaves', day, () => waveDrawing(day))) {
      const { tiltMinutes, orbitMinutes } = getEquationOfTimeParts(
        new Date(day)
      );
      setText(
        'waveToday',
        keepUnits(
          `On the day shown: tilt ${formatTerm(Math.round(tiltMinutes * 60))}, orbit ${formatTerm(Math.round(orbitMinutes * 60))}.`
        )
      );
    }
  };
};
