// The sundial as SVG, in millimetres: the plate on screen and on paper, the
// gnomon to cut out, and the curve of the corrections. The geometry is in
// sundial.js.

import { formatCoordinates } from './format.js';
import { correctionYear, PLATE, turningDays } from './sundial.js';

const mm = value => Number(value.toFixed(2));

/* ── The plate ──────────────────────────────────────────────────────── */

// From the plate's own coordinates, y towards the pole, to SVG's.
const toSvg =
  ({ back }) =>
  ({ x, y }) => [mm(x + PLATE.width / 2), mm(PLATE.height - back - y)];

const segment = (className, [x1, y1], [x2, y2]) =>
  `<line class="${className}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// The half hours reach this far in from the frame, along their line.
const HALF_HOUR = 6;
const inwards = ({ from, edge }, by) => {
  const t = Math.min(1, by / distance(from, edge));
  return {
    x: edge.x + (from.x - edge.x) * t,
    y: edge.y + (from.y - edge.y) * t
  };
};

// The finest division of an hour whose marks stay this far apart on paper.
const LEAST_GAP = 1.4;
const minuteStep = (marks, hour) => {
  const inHour = marks.filter(m => m.hour >= hour && m.hour <= hour + 1);
  const gaps = inHour.slice(1).map((m, i) => distance(m.edge, inHour[i].edge));
  const least = Math.min(Infinity, ...gaps);
  return [5, 10, 15, 30].find(step => (least * step) / 5 >= LEAST_GAP) ?? 60;
};

const NUMBER_SIZE = 6.4;
// Numbers shrink where the hours crowd together.
const numberSize = hours => {
  const gaps = hours
    .slice(1)
    .map((h, i) => distance(h.number, hours[i].number));
  return Math.max(3.6, Math.min(NUMBER_SIZE, Math.min(...gaps, 99) * 0.8));
};

const minuteMarks = (marks, at) => {
  const steps = new Map();
  return marks
    .map(mark => {
      const hour = Math.floor(mark.hour + 1e-6);
      const minutes = Math.round((mark.hour - hour) * 60);
      if (minutes === 0) return '';
      if (!steps.has(hour)) steps.set(hour, minuteStep(marks, hour));
      if (minutes % steps.get(hour) !== 0) return '';
      const isHalf = minutes === 30;
      const inner = isHalf ? inwards(mark, HALF_HOUR) : mark.edge;
      const outer = mark.outside(minutes % 15 === 0 ? 2.8 : 1.6);
      return segment('dial__minute', at(inner), at(outer));
    })
    .join('');
};

/**
 * The lines and numbers of the plate.
 *
 * @param {object} dial from createDial
 * @param {{glue?: boolean}} [options] `glue` marks where the tabs go, on paper
 */
export const drawPlate = (dial, { glue = false } = {}) => {
  const at = toSvg(dial);
  const { frame, gnomon, hours, marks, noon, latitude } = dial;
  const [left, top] = at({ x: frame.left, y: frame.top });
  const [right, bottom] = at({ x: frame.right, y: frame.bottom });
  const size = numberSize(hours);
  const [footX, footY] = at({ x: 0, y: 0 });
  const [, endY] = at({ x: 0, y: gnomon.foot });
  return (
    `<rect class="dial__frame" x="${left}" y="${top}" width="${mm(right - left)}" height="${mm(bottom - top)}"/>` +
    (glue
      ? `<rect class="dial__glue" x="${footX - 8}" y="${endY}" width="16" height="${mm(footY - endY)}"/>`
      : '') +
    (noon ? segment('dial__noon', at(noon.from), at(noon.edge)) : '') +
    hours
      .map(hour => segment('dial__hour', at(hour.from), at(hour.outside(4))))
      .join('') +
    minuteMarks(marks, at) +
    hours
      .map(({ number, name }) => {
        const [x, y] = at(number);
        return `<text class="dial__number" x="${x}" y="${mm(y + size * 0.35)}" font-size="${mm(size)}" text-anchor="middle">${name}</text>`;
      })
      .join('') +
    `<path class="dial__arrow" d="M${footX} ${footY + 11}v-6.5m-1.8 2.2l1.8 -2.2l1.8 2.2"/>` +
    `<text class="dial__pole" x="${footX + 3.4}" y="${mm(footY + 10.2)}">${latitude < 0 ? 'S' : 'N'}</text>` +
    `<circle class="dial__foot" cx="${footX}" cy="${footY}" r="1.4"/>`
  );
};

// The gnomon from above, and the shadow it throws. `reading` is the mark for
// the time the dial shows.
export const drawShadow = (dial, shadow, reading) => {
  const at = toSvg(dial);
  const { gnomon } = dial;
  const standing = segment(
    'dial__gnomon',
    at({ x: 0, y: 0 }),
    at({ x: 0, y: gnomon.foot })
  );
  if (!shadow) return standing;
  const corners = shadow.map(corner => at(corner).join(' ')).join('L');
  const [, start, tip] = shadow;
  const rest = reading
    ? segment('dial__edge dial__edge--on', at(tip), at(reading.outside(4)))
    : '';
  return (
    `<path class="dial__shadow" d="M${corners}Z"/>` +
    (reading && distance(start, tip) < distance(start, reading.edge)
      ? rest
      : '') +
    segment('dial__edge', at(start), at(tip)) +
    standing
  );
};

export const drawDial = (dial, shadow, reading) => {
  const at = toSvg(dial);
  const [x, y] = reading ? at(reading.edge) : [];
  return (
    `<clipPath id="plate"><rect width="${PLATE.width}" height="${PLATE.height}" rx="2"/></clipPath>` +
    `<rect class="dial__plate" x="0.3" y="0.3" width="${PLATE.width - 0.6}" height="${PLATE.height - 0.6}" rx="2"/>` +
    `<g clip-path="url(#plate)">${drawPlate(dial)}${drawShadow(dial, shadow, reading)}</g>` +
    (shadow && reading
      ? `<circle class="dial__sun" cx="${x}" cy="${y}" r="2.6"/>`
      : '')
  );
};

/* ── The gnomon, to cut out ─────────────────────────────────────────── */

const TAB = 8;

// Two mirrored halves that fold along the style, because a fold is the
// straightest edge paper has, and a tab on each to glue it down by.
export const gnomonPattern = ({ angle, start, tip, foot }) => {
  const along = {
    y: Math.cos((angle * Math.PI) / 180),
    z: Math.sin((angle * Math.PI) / 180)
  };
  // u runs along the style, v away from it into the paper of one half.
  const place = (y, z) => ({
    u: (y - start.y) * along.y + (z - start.z) * along.z,
    v: (y - start.y) * along.z - (z - start.z) * along.y
  });
  const length = Math.hypot(tip.y - start.y, tip.z - start.z);
  const half = {
    start: { u: 0, v: 0 },
    corner: place(0, 0),
    tabNear: place(TAB / 2, -TAB),
    tabFar: place(foot - TAB / 2, -TAB),
    end: place(foot, 0),
    tip: { u: length, v: 0 }
  };
  const points = Object.values(half);
  const u = points.map(p => p.u);
  const v = Math.max(...points.map(p => p.v));
  return {
    half,
    left: Math.min(...u),
    width: Math.max(...u) - Math.min(...u),
    height: 2 * v
  };
};

const drawGnomon = gnomon => {
  const { half, left, width, height } = gnomonPattern(gnomon);
  const at = ({ u, v }, side) =>
    `${mm(u - left + 1)} ${mm(height / 2 + 1 + side * v)}`;
  const outline = [1, -1].map(side =>
    ['start', 'corner', 'tabNear', 'tabFar', 'end', 'tip'].map(name =>
      at(half[name], side)
    )
  );
  const middle = height / 2 + 1;
  const [startX, tipX] = [half.start.u - left + 1, half.tip.u - left + 1];
  return (
    `<svg class="sheet__gnomon" viewBox="0 0 ${mm(width + 2)} ${mm(height + 2)}" style="width:${mm(width + 2)}mm;height:${mm(height + 2)}mm">` +
    `<path class="cut" d="M${outline[0].join('L')}L${outline[1].reverse().join('L')}Z"/>` +
    [1, -1]
      .map(
        side =>
          `<path class="fold" d="M${at(half.corner, side)}L${at(half.end, side)}"/>`
      )
      .join('') +
    `<path class="fold" d="M${mm(startX)} ${mm(middle)}H${mm(tipX)}"/>` +
    `<text class="sheet__small" x="${mm(tipX - 5)}" y="${mm(middle - 1.4)}" text-anchor="end">fold: this edge tells the time</text>` +
    `</svg>`
  );
};

/* ── The curve of the corrections ───────────────────────────────────── */

const CURVE = { left: 72, right: 182, top: 10.5, bottom: 31 };
const signed = minutes =>
  `${minutes < 0 ? '−' : '+'}${Math.abs(Math.round(minutes))}`;

// Minutes to add to the shadow's time, by date. `constant` is what a dial in sun
// time needs on top, for the longitude.
export const drawCorrections = (year, constant = 0) => {
  const days = correctionYear(year).map(({ date, minutes }) => ({
    date,
    minutes: minutes + constant
  }));
  const values = days.map(day => day.minutes);
  const low = Math.floor(Math.min(...values) / 5) * 5;
  const high = Math.ceil(Math.max(...values) / 5) * 5;
  const { left, right, top, bottom } = CURVE;
  const x = index => left + (index / days.length) * (right - left);
  const y = minutes => top + ((high - minutes) / (high - low)) * (bottom - top);
  const levels = Array.from(
    { length: (high - low) / 5 + 1 },
    (_, i) => low + i * 5
  );
  const months = days.flatMap(({ date }, i) =>
    date.getUTCDate() === 1
      ? [{ i, name: 'JFMAMJJASOND'[date.getUTCMonth()] }]
      : []
  );
  return (
    `<text class="sheet__label" x="${left - 7}" y="4.5">Minutes to add to the shadow, by date</text>` +
    levels
      .map(
        level =>
          `<path class="${level === 0 ? 'curve__zero' : 'curve__level'}" d="M${left} ${mm(y(level))}H${right}"/>` +
          (level % 10 === 0
            ? `<text class="sheet__small" x="${left - 1.5}" y="${mm(y(level) + 1)}" text-anchor="end">${level === 0 ? '0' : signed(level)}</text>`
            : '')
      )
      .join('') +
    [...months, { i: days.length, name: '' }]
      .map(
        ({ i, name }) =>
          `<path class="curve__level" d="M${mm(x(i))} ${top}V${bottom + 1}"/>` +
          `<text class="sheet__small" x="${mm(x(i + 15))}" y="${bottom + 4}" text-anchor="middle">${name}</text>`
      )
      .join('') +
    `<path class="curve" d="${days
      .map(
        ({ minutes }, i) =>
          `${i ? 'L' : 'M'}${mm(x(i + 0.5))} ${mm(y(minutes))}`
      )
      .join('')}"/>` +
    turningDays(days)
      .map(day => {
        const index = days.indexOf(day);
        const isPeak = day.minutes > days[index - 1].minutes;
        return `<text class="curve__value" x="${mm(x(index))}" y="${mm(y(day.minutes) + (isPeak ? -1.2 : 3.4))}" text-anchor="middle">${signed(day.minutes)}</text>`;
      })
      .join('')
  );
};

/* ── The A4 sheet ───────────────────────────────────────────────────── */

const STRIP = 37;

const escape = text => text.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

/**
 * One sheet of A4: the plate, with the corrections beside it, the gnomon and how
 * to put them together.
 *
 * @param {object} dial from createDial
 * @param {{place: string, clock: string, year: number, constant: number,
 *   addsHour: boolean}} options `clock` names what the numbers show;
 *   `constant` is what sun time needs added for the longitude
 */
export const drawSheet = (dial, { place, clock, year, constant, addsHour }) => {
  const height = PLATE.height + STRIP;
  const pole = dial.latitude < 0 ? 'south' : 'north';
  const names = escape(place).split(', ');
  return (
    `<svg class="sheet__plate" viewBox="0 0 ${PLATE.width} ${height}" style="width:${PLATE.width}mm;height:${height}mm">` +
    `<rect class="cut" x="0.2" y="0.2" width="${PLATE.width - 0.4}" height="${height - 0.4}"/>` +
    drawPlate(dial, { glue: true }) +
    `<g transform="translate(0 ${PLATE.height - 1})">` +
    names
      .map(
        (name, i) =>
          `<text class="${i ? 'sheet__label' : 'sheet__place'}" x="8" y="${i ? 14 : 8}" font-size="${i ? 3.8 : mm(Math.min(5.6, 110 / name.length))}">${name}</text>`
      )
      .join('') +
    `<text class="sheet__small" x="8" y="22">${formatCoordinates({ lat: dial.latitude, lng: dial.longitude })}</text>` +
    `<text class="sheet__small" x="8" y="26.5">Numbers show ${clock}</text>` +
    `<text class="sheet__small" x="8" y="31">exactaclock.sundbergsolutions.se</text>` +
    drawCorrections(year, constant) +
    `</g></svg>` +
    drawGnomon(dial.gnomon) +
    `<div class="sheet__text"><ol>` +
    `<li>Cut out the plate and the gnomon. Thin card lasts longest.</li>` +
    `<li>Fold the gnomon in two along the middle, glue the halves together, and fold the tabs outwards.</li>` +
    `<li>Glue the tabs to the dotted patch, the low end at the small circle.</li>` +
    `<li>Lay the dial flat in the sun and turn it until it is right, today’s minutes included. The arrow then points true ${pole}.</li>` +
    `</ol>` +
    `<p>The straight edge of the shadow shows the hour. Add the minutes for the date to get the clock${addsHour ? ', and an hour in summer time' : ''}.</p>` +
    `<svg class="sheet__scale" viewBox="0 0 52 5" style="width:52mm;height:5mm"><path class="cut" d="M1 1v3M1 2.5h50M51 1v3"/></svg>` +
    `<p>50 mm at full size. Any size works, as long as the print isn’t stretched.</p>` +
    `</div>`
  );
};
