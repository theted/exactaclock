// The sum behind the clock, and the three drawings under "How it works".

import { daysInYear } from './date.js';
import { formatClock, formatLongitude } from './format.js';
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

export const zoneDrawing = ({ timezone, adjustmentRatio }) => {
  const [left, right, middle] = [40, 280, 160];
  const you = middle + adjustmentRatio * ((right - left) / 2);
  const column = (x, className, minutes, lng) =>
    `<line class="${className}" x1="${x}" y1="52" x2="${x}" y2="160"/>` +
    `<circle class="draw__sun" cx="${x}" cy="38" r="7"/>` +
    `<text x="${x}" y="18" text-anchor="middle">${minutes}</text>` +
    `<text x="${x}" y="178" text-anchor="middle">${formatLongitude(lng)}</text>`;
  return (
    `<rect class="draw__wedge" x="${left}" y="52" width="${right - left}" height="108"/>` +
    column(left, 'draw__dash', '12:30', timezone.west) +
    column(middle, 'draw__sun-line', '12:00', timezone.center) +
    column(right, 'draw__dash', '11:30', timezone.east) +
    `<line class="draw__line" x1="${middle}" y1="112" x2="${you}" y2="112"/>` +
    `<circle class="draw__you" cx="${you}" cy="112" r="6"/>` +
    `<text x="${you < middle ? you - 12 : you + 12}" y="116" text-anchor="${you < middle ? 'end' : 'start'}">you</text>` +
    `<text x="160" y="212" text-anchor="middle">when the average sun is highest</text>`
  );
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
    `<text x="${WAVE.left}" y="180">−15, late</text>` +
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
    draw('drawZone', `${timezone.offset}|${adjustmentRatio.toFixed(3)}`, () =>
      zoneDrawing(result)
    );
    if (draw('drawWaves', day, () => waveDrawing(day))) {
      const { tiltMinutes, orbitMinutes } = getEquationOfTimeParts(
        new Date(day)
      );
      setText(
        'waveToday',
        `On the day shown: tilt ${formatTerm(Math.round(tiltMinutes * 60))}, orbit ${formatTerm(Math.round(orbitMinutes * 60))}.`
      );
    }
  };
};
