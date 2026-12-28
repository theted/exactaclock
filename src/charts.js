// Geometry for the two drawings, then the SVG that shows it.

import { getExactTime } from './exactaclock.js';
import { formatClock, formatDuration } from './format.js';
import { getSolarCoordinates, getSunAltitude, getSunEvents } from './sun.js';

const MS_PER_MINUTE = 60 * 1000;
const MS_PER_DAY = 24 * 60 * MS_PER_MINUTE;

/* ── Analemma ───────────────────────────────────────────────────────── */

// Horizontal: minutes the sun is from the clock (± MAX_MINUTES). Vertical: the
// sun's declination, flipped south of the equator so summer is always on top.
export const ANALEMMA = {
  width: 400,
  height: 400,
  left: 20,
  right: 380,
  top: 44,
  bottom: 340,
  maxMinutes: 50,
  maxDeclination: 23.6
};

export const analemmaX = minutes => {
  const { left, right, maxMinutes } = ANALEMMA;
  const clamped = Math.max(-maxMinutes, Math.min(maxMinutes, minutes));
  return left + ((clamped + maxMinutes) / (2 * maxMinutes)) * (right - left);
};

export const analemmaY = (declination, lat) => {
  const { top, bottom, maxDeclination } = ANALEMMA;
  const up = lat < 0 ? -declination : declination;
  return top + ((maxDeclination - up) / (2 * maxDeclination)) * (bottom - top);
};

// The sun's place at the zone's clock noon on a given day.
export const analemmaPoint = (noonUtc, coordinates) => {
  const { adjustmentMinutes, timezone } = getExactTime(
    coordinates,
    new Date(noonUtc)
  );
  const { equationOfTimeMinutes, declination } = getSolarCoordinates(
    new Date(noonUtc - timezone.offset * 60 * MS_PER_MINUTE)
  );
  const minutes = adjustmentMinutes + equationOfTimeMinutes;
  return {
    minutes,
    x: analemmaX(minutes),
    y: analemmaY(declination, coordinates.lat)
  };
};

export const analemmaYear = (year, coordinates) => {
  const start = Date.UTC(year, 0, 1, 12);
  const days = (Date.UTC(year + 1, 0, 1, 12) - start) / MS_PER_DAY;
  return Array.from({ length: days }, (_, day) =>
    analemmaPoint(start + day * MS_PER_DAY, coordinates)
  );
};

const toPath = points =>
  points
    .map(({ x, y }, i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join('');

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');

// The month labels that have room around the loop without colliding.
const LABELLED_MONTHS = [0, 1, 3, 4, 6, 7, 9, 10];

// Beside its dot, on the side away from the loop. A name that would lie across
// the clock line moves closer to its dot or over to the far side of the line, or
// stays out if that is far.
const NAME_WIDTH = 27;
const FARTHEST_NAME = 40;
export const monthNameX = (x, isEast) => {
  const side = isEast ? 1 : -1;
  const toLine = (analemmaX(0) - x) * side;
  const gap = [9, 6, toLine + 6].find(
    start => toLine <= 0 || start > toLine + 4 || start + NAME_WIDTH < toLine
  );
  return gap > FARTHEST_NAME ? null : x + side * gap;
};

const monthMarks = (year, points, sun) => {
  const centreX = points.reduce((sum, p) => sum + p.x, 0) / points.length;
  return MONTHS.map((name, month) => {
    const day = (Date.UTC(year, month, 1) - Date.UTC(year, 0, 1)) / MS_PER_DAY;
    const { x, y } = points[day];
    const dot = `<circle class="analemma__month" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.5"/>`;
    const crowded = Math.hypot(x - sun.x, y - sun.y) < 40;
    if (!LABELLED_MONTHS.includes(month) || crowded) return dot;
    const east = x >= centreX;
    const nameX = monthNameX(x, east);
    if (nameX === null) return dot;
    return `${dot}<text class="analemma__label" x="${nameX.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="${east ? 'start' : 'end'}">${name}</text>`;
  }).join('');
};

export const analemmaLabel = minutes => {
  if (Math.abs(minutes) < 1 / 60) return 'On time';
  return `${formatDuration(minutes)} ${minutes > 0 ? 'ahead' : 'behind'}`;
};

// `day` is 12:00 UTC of the calendar day being shown.
export const drawAnalemma = (svg, day, coordinates) => {
  const year = new Date(day).getUTCFullYear();
  const points = analemmaYear(year, coordinates);
  const today = analemmaPoint(day, coordinates);
  const { top, bottom } = ANALEMMA;
  const clockX = analemmaX(0);
  const ticks = [-45, -30, -15, 0, 15, 30, 45]
    .map(
      minutes =>
        `<line class="analemma__tick" x1="${analemmaX(minutes)}" x2="${analemmaX(minutes)}" y1="${bottom + 16}" y2="${bottom + 22}"/>` +
        `<text class="analemma__label" x="${analemmaX(minutes)}" y="${bottom + 37}" text-anchor="middle">${Math.abs(minutes)}</text>`
    )
    .join('');
  svg.innerHTML =
    `<line class="analemma__clock" x1="${clockX}" x2="${clockX}" y1="${top - 14}" y2="${bottom + 16}"/>` +
    `<text class="analemma__title" x="${clockX}" y="${top - 24}" text-anchor="middle">Your clock</text>` +
    `<line class="analemma__axis" x1="${analemmaX(-50)}" x2="${analemmaX(50)}" y1="${bottom + 16}" y2="${bottom + 16}"/>` +
    ticks +
    `<text class="analemma__label" x="${analemmaX(-50)}" y="${bottom + 55}">minutes behind</text>` +
    `<text class="analemma__label" x="${analemmaX(50)}" y="${bottom + 55}" text-anchor="end">minutes ahead</text>` +
    `<path class="analemma__loop" d="${toPath(points)}Z"/>` +
    monthMarks(year, points, today) +
    `<line class="analemma__gap" x1="${clockX}" x2="${today.x.toFixed(1)}" y1="${today.y.toFixed(1)}" y2="${today.y.toFixed(1)}"/>` +
    `<circle class="analemma__halo" cx="${today.x.toFixed(1)}" cy="${today.y.toFixed(1)}" r="20"/>` +
    `<circle class="analemma__sun" cx="${today.x.toFixed(1)}" cy="${today.y.toFixed(1)}" r="10"/>`;
  svg.setAttribute(
    'aria-label',
    `Figure of eight showing where the sun is at clock noon through the year. On the selected day it is ${analemmaLabel(today.minutes)}.`
  );
};

/* ── The day's arc ──────────────────────────────────────────────────── */

// One zone-clock day, midnight to midnight.
export const dayArc = (noonUtc, coordinates) => {
  const { timezone } = getExactTime(coordinates, new Date(noonUtc));
  const start = noonUtc - (12 + timezone.offset) * 60 * MS_PER_MINUTE;
  const events = getSunEvents(noonUtc, coordinates);
  const fraction = date => (date.getTime() - start) / MS_PER_DAY;
  const samples = Array.from({ length: 145 }, (_, i) => ({
    at: i / 144,
    altitude: getSunAltitude(
      new Date(start + (i / 144) * MS_PER_DAY),
      coordinates
    )
  }));
  return {
    start,
    events,
    samples,
    fraction,
    coordinates,
    offset: timezone.offset
  };
};

export const describeDaylight = ({ events, offset }) => {
  if (events.polar === 'day') return 'The sun does not set on this day.';
  if (events.polar === 'night') return 'The sun does not rise on this day.';
  const clock = date =>
    formatClock(new Date(date.getTime() + offset * 60 * MS_PER_MINUTE), {
      seconds: false
    });
  return `Sunrise ${clock(events.sunrise)}, sunset ${clock(events.sunset)} on the zone clock.`;
};

// Drawn at the element's real pixel size, so text never scales or stretches.
export const drawDayArc = (svg, arc, now, { width, height }) => {
  if (!width || !height) return;
  const horizon = Math.round(height * 0.66);
  const peak = Math.max(30, ...arc.samples.map(s => s.altitude));
  const x = at => at * width;
  const y = altitude =>
    altitude >= 0
      ? horizon - (altitude / peak) * (horizon - 40)
      : horizon - (altitude / 90) * (height - horizon - 36);
  const path = toPath(arc.samples.map(s => ({ x: x(s.at), y: y(s.altitude) })));

  const clock = date =>
    formatClock(new Date(date.getTime() + arc.offset * 60 * MS_PER_MINUTE), {
      seconds: false
    });
  const clockNoon = x(0.5);
  const sunNoon = x(arc.fraction(arc.events.noon));
  const sunFirst = sunNoon < clockNoon;
  const noonLabel = (at, left, text, className) =>
    `<text class="${className}" x="${(at + (left ? -8 : 8)).toFixed(1)}" y="18" text-anchor="${left ? 'end' : 'start'}">${text}</text>`;

  const hours = [0, 6, 12, 18, 24]
    .map(hour => {
      const anchor = hour === 0 ? 'start' : hour === 24 ? 'end' : 'middle';
      return `<text class="day__hour" x="${Math.max(12, Math.min(width - 12, x(hour / 24)))}" y="${height - 10}" text-anchor="${anchor}">${String(hour % 24).padStart(2, '0')}:00</text>`;
    })
    .join('');

  const at = Math.max(0, Math.min(1, arc.fraction(now)));
  const altitude = getSunAltitude(now, arc.coordinates);

  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.innerHTML =
    `<rect class="day__ground" x="0" y="${horizon}" width="${width}" height="${height - horizon}"/>` +
    `<clipPath id="above"><rect x="0" y="0" width="${width}" height="${horizon}"/></clipPath>` +
    `<clipPath id="below"><rect x="0" y="${horizon}" width="${width}" height="${height - horizon}"/></clipPath>` +
    `<line class="day__horizon" x1="0" x2="${width}" y1="${horizon}" y2="${horizon}"/>` +
    `<path class="day__path" clip-path="url(#above)" d="${path}"/>` +
    `<path class="day__path day__path--night" clip-path="url(#below)" d="${path}"/>` +
    `<line class="day__clock-noon" x1="${clockNoon}" x2="${clockNoon}" y1="6" y2="${horizon}"/>` +
    `<line class="day__sun-noon" x1="${sunNoon.toFixed(1)}" x2="${sunNoon.toFixed(1)}" y1="6" y2="${horizon}"/>` +
    noonLabel(clockNoon, !sunFirst, 'Clock noon 12:00', 'day__label') +
    noonLabel(
      sunNoon,
      sunFirst,
      `Sun noon ${clock(arc.events.noon)}`,
      'day__label day__label--sun'
    ) +
    hours +
    `<circle class="day__halo" cx="${x(at).toFixed(1)}" cy="${y(altitude).toFixed(1)}" r="18"/>` +
    `<circle class="day__sun${altitude < 0 ? ' day__sun--down' : ''}" cx="${x(at).toFixed(1)}" cy="${y(altitude).toFixed(1)}" r="9"/>`;
};
