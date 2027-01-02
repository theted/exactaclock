// "A sundial for exactly here": the dial on screen, with the shadow it would
// throw now, and the sheet of paper to print. The geometry is in sundial.js.

import { MINUTES_PER_DEGREE } from './constants.js';
import { describeDayLength } from './daylight.js';
import { nearSunOffset } from './exactaclock.js';
import {
  formatClock,
  formatDuration,
  formatLatitude,
  formatPlace,
  keepUnits
} from './format.js';
import {
  getSunAltitude,
  getSunEvents,
  getSunPosition,
  HORIZON_ALTITUDE
} from './sun.js';
import { createDial, gnomonShadow } from './sundial.js';
import { drawDial, drawSheet } from './sundial-draw.js';

const $ = id => document.getElementById(id);
const MS_PER_MINUTE = 60 * 1000;
const MS_PER_DAY = 24 * 60 * MS_PER_MINUTE;
const KM_PER_DEGREE = 111.32;

/* ── What the dial shows (tested) ───────────────────────────────────── */

// "UTC+1", or "UTC+5:30" for the clocks that go by half hours.
export const zoneClock = minutes => {
  const total = Math.abs(minutes);
  const rest = total % 60 ? `:${String(total % 60).padStart(2, '0')}` : '';
  return `UTC${minutes < 0 ? '-' : '+'}${Math.floor(total / 60)}${rest}`;
};

// Standard time on this device, in minutes ahead of UTC: the smaller of its
// midwinter and midsummer offsets, whichever half of the Earth it is on.
export const deviceStandardOffset = year =>
  -Math.max(
    ...[0, 6].map(month => new Date(year, month, 1).getTimezoneOffset())
  );

// A clock farther than this from the sun belongs to somewhere else: a traveller's
// phone that hasn't noticed yet. The real record, in western China, is 3 hours.
const FARTHEST_CLOCK = 200;

/**
 * The clock a dial should agree with, in minutes ahead of UTC: the zone's, as on
 * the rest of the page, but for a visitor standing here the one on their wall.
 * Paris goes by UTC+1, though it lies in UTC+0.
 */
export const clockOffset = (
  { timezone, solarOffsetMinutes },
  deviceOffset = null
) => {
  const zone = timezone.offset * 60;
  if (deviceOffset === null) return zone;
  const offset = nearSunOffset(deviceOffset, solarOffsetMinutes);
  return Math.abs(offset - solarOffsetMinutes) < FARTHEST_CLOCK ? offset : zone;
};

// How far the dial's own clock is ahead of UTC, for each of the choices.
export const dialOffset = (choice, clock, { solarOffsetMinutes }) =>
  ({ zone: clock, summer: clock + 60, sun: solarOffsetMinutes })[choice];

// How far east or west a dial made here is right to the minute, in km.
export const goodForKm = lat =>
  (KM_PER_DEGREE * Math.cos((lat * Math.PI) / 180)) / MINUTES_PER_DEGREE;

export const describeDial = ({ coordinates, solarOffsetMinutes }, clock) => {
  const turn = Math.round(Math.abs(solarOffsetMinutes - clock));
  const turned =
    turn === 0
      ? 'need no turning for your longitude'
      : `are turned ${turn} ${turn === 1 ? 'minute' : 'minutes'} for your longitude`;
  const km = Math.round(goodForKm(coordinates.lat));
  const range =
    km < 1
      ? ''
      : ` That makes it right to the minute for ${km} km to the east and west.`;
  return `Print it, fold it, put it in the sun. Its hour lines are spaced for ${formatLatitude(coordinates.lat)} and ${turned}.${range}`;
};

const roundToMinute = ms => Math.round(ms / MS_PER_MINUTE) * MS_PER_MINUTE;

const whenItRises = (day, coordinates, now, offset) => {
  const today = getSunEvents(day, coordinates);
  // Through a polar night the answer is a date.
  if (today.polar) return describeDayLength(day, coordinates);
  const { sunrise } =
    now < today.sunrise ? today : getSunEvents(day + MS_PER_DAY, coordinates);
  if (!sunrise) return '';
  const clock = new Date(sunrise.getTime() + offset * MS_PER_MINUTE);
  return `It rises at ${formatClock(clock, { seconds: false })} on a ${zoneClock(offset)} clock.`;
};

// The shadow in words: what it shows and how that becomes the time.
export const describeReading = (
  { now, coordinates, equationOfTimeMinutes },
  { choice, clock: wall, offset, isUp, isOnPlate = true, day }
) => {
  // The sun is up from when its upper edge is, and throws a shadow on a level
  // plate once its middle is: minutes later, or all of a short arctic day.
  if (!isUp && getSunAltitude(now, coordinates) > HORIZON_ALTITUDE) {
    return 'The sun is up, but too low to throw a shadow on the plate.';
  }
  if (!isUp) {
    return `The sun is down, so there is no shadow to read. ${whenItRises(day, coordinates, now, wall)}`;
  }
  if (!isOnPlate) {
    return 'The sun is up, but so low that the shadow misses the numbers.';
  }
  const clock = now.getTime() + offset * MS_PER_MINUTE;
  const shown = formatClock(
    new Date(roundToMinute(clock + equationOfTimeMinutes * MS_PER_MINUTE)),
    { seconds: false }
  );
  if (choice === 'sun') {
    return `The shadow stands at ${shown}, the same sun time as at the top of the page.`;
  }
  const early = equationOfTimeMinutes > 0;
  return `The shadow stands at ${shown}. The sun is running ${formatDuration(equationOfTimeMinutes)} ${early ? 'early' : 'late'}, so a clock shows ${formatClock(new Date(clock), { seconds: false })}.`;
};

/* ── Wiring ─────────────────────────────────────────────────────────── */

export const createSundial = () => {
  const [svg, sheet] = [$('dial'), $('dialSheet')];
  const choices = [...document.querySelectorAll('[name="dialClock"]')];
  let latest = null;
  let made = { key: '' };
  let drawn = '';

  const draw = () => {
    const { result, day, isHere } = latest;
    const { now, coordinates, solarOffsetMinutes } = result;
    const choice = choices.find(input => input.checked).value;
    const clock = clockOffset(
      result,
      isHere ? deviceStandardOffset(now.getFullYear()) : null
    );
    const offset = dialOffset(choice, clock, result);

    const key = [coordinates.lat, coordinates.lng, choice, clock].join('|');
    const year = new Date(day).getUTCFullYear();
    if (made.key !== `${key}|${year}`) {
      made = { key: `${key}|${year}`, dial: createDial(coordinates, offset) };
      const zone = zoneClock(clock);
      const summer = zoneClock(clock + 60);
      $('dialZone').textContent = `${zone} clocks`;
      $('dialSummer').textContent = `${summer}, for summer time`;
      $('dialLede').textContent = keepUnits(describeDial(result, clock));
      sheet.innerHTML = drawSheet(made.dial, {
        place: formatPlace(result.nearestCity),
        clock: {
          zone: `${zone} time`,
          summer: `${summer} time`,
          sun: 'sun time'
        }[choice],
        year,
        constant: choice === 'sun' ? clock - solarOffsetMinutes : 0,
        addsHour: choice !== 'summer'
      });
    }

    const minute = Math.floor(now.getTime() / MS_PER_MINUTE);
    if (drawn === `${made.key}|${minute}`) return;
    drawn = `${made.key}|${minute}`;
    const { dial } = made;
    const sun = getSunPosition(now, coordinates);
    const shadow = gnomonShadow(dial, sun);
    const shown = new Date(
      now.getTime() + (offset + result.equationOfTimeMinutes) * MS_PER_MINUTE
    );
    const hour = shown.getUTCHours() + shown.getUTCMinutes() / 60;
    const mark = shadow && dial.markAt(hour);
    svg.innerHTML = drawDial(dial, shadow, mark);
    const reading = describeReading(result, {
      choice,
      clock,
      offset,
      isUp: Boolean(shadow),
      isOnPlate: Boolean(mark),
      day
    });
    $('dialReading').textContent = keepUnits(reading);
    svg.setAttribute(
      'aria-label',
      `A sundial seen from above, with its gnomon and numbers for ${choices.find(input => input.checked).parentElement.textContent.trim()}. ${reading}`
    );
  };

  choices.forEach(input => input.addEventListener('change', draw));

  // The sheet is printed from the top of the document, on its own.
  $('printDial').addEventListener('click', () => {
    // Left over if this browser never said that the last print was done.
    document.querySelector('.print-page')?.remove();
    const page = document.createElement('div');
    page.className = 'print-page';
    page.innerHTML = '<style>@page { size: A4 portrait; margin: 0; }</style>';
    page.append(sheet.cloneNode(true));
    page.lastElementChild.removeAttribute('id');
    document.body.append(page);
    document.body.dataset.printing = 'sundial';
    window.addEventListener(
      'afterprint',
      () => {
        page.remove();
        delete document.body.dataset.printing;
      },
      { once: true }
    );
    window.print();
  });

  return next => {
    latest = next;
    draw();
  };
};
