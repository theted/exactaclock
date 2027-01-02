import {
  dayArc,
  describeDaylight,
  drawAnalemma,
  drawDayArc
} from './charts.js';
import { dayOfYear, daysInYear } from './date.js';
import { describeDayLength } from './daylight.js';
import { nearSunOffset } from './exactaclock.js';
import {
  formatClock,
  formatCoordinates,
  formatDate,
  formatDistance,
  formatDuration,
  formatLongitude,
  formatOffset,
  formatPlace,
  keepUnits
} from './format.js';
import { zoneNoon } from './noons.js';
import { describeSky, getSky } from './sky.js';
import { clockFaces, sumTerms } from './sum.js';
import { getSunAltitude } from './sun.js';

export const $ = id => document.getElementById(id);

export const sizeOf = element => ({
  width: element.clientWidth,
  height: element.clientHeight
});

// 12:00 UTC on the calendar day the zone clock shows.
export const shownDay = standardTime =>
  new Date(standardTime).setUTCHours(12, 0, 0, 0);

// Writes only when the text actually changes, so a tick is cheap.
const setText = (id, text) => {
  const element = $(id);
  if (element.textContent !== text) element.textContent = text;
};

const STATUS_LABELS = {
  idle: 'Starting at Greenwich',
  locating: 'Locating…',
  live: 'Live location',
  manual: 'Pinned on map',
  error: 'Location off'
};

/* ── Pure helpers (tested) ──────────────────────────────────────────── */

const isZero = minutes => Math.round(Math.abs(minutes) * 60) === 0;

// The sun-versus-clock story, in words. The difference is the one between the
// big clock (apparent time) and the zone clock: where you stand in the zone plus
// the equation of time.
export const describeDifference = ({
  adjustmentMinutes,
  equationOfTimeMinutes = 0,
  timezone,
  closestTimezones: [{ distanceKm }]
}) => {
  const zone = timezone.name;
  const meridian = `${formatLongitude(timezone.center)} meridian`;
  // The same whole seconds as in the sum further down the page.
  const terms = sumTerms({ adjustmentMinutes, equationOfTimeMinutes });
  const total = terms.total / 60;
  const early = terms.season / 60;

  const place = isZero(adjustmentMinutes)
    ? `You’re right on the ${meridian}, so where you stand adds nothing.`
    : `You’re ${formatDistance(distanceKm)} ${adjustmentMinutes > 0 ? 'east' : 'west'} of the ${meridian}, which puts the sun ${formatDuration(adjustmentMinutes)} ${adjustmentMinutes > 0 ? 'ahead' : 'behind'}.`;
  const season = isZero(early)
    ? ''
    : ` At this time of year the sun itself runs ${formatDuration(early)} ${early > 0 ? 'early' : 'late'}.`;
  const detail = `${place}${season}`;

  if (isZero(total)) {
    return { amount: 'In step', direction: `with ${zone} clocks`, detail };
  }

  return {
    amount: formatDuration(total),
    direction: `${total > 0 ? 'ahead of' : 'behind'} ${zone} clocks`,
    detail
  };
};

// The wall clock in front of a visitor follows political borders and daylight
// saving, which the zones here don't. `deviceOffsetMinutes` is east of UTC.
export const describeDeviceClock = (
  { timezone, solarOffsetMinutes, equationOfTimeMinutes },
  deviceOffsetMinutes
) => {
  const offset = nearSunOffset(deviceOffsetMinutes, solarOffsetMinutes);
  if (offset === timezone.offset * 60) return '';
  const difference = solarOffsetMinutes + equationOfTimeMinutes - offset;
  const gap = isZero(difference)
    ? 'in step with'
    : `${formatDuration(difference)} ${difference > 0 ? 'ahead of' : 'behind'}`;
  return `This device is set to UTC${formatOffset(deviceOffsetMinutes)}, for daylight saving or a border. Against its clock the sun is ${gap}.`;
};

export const renderDeviceClock = (result, { isHere }) => {
  const text = isHere
    ? describeDeviceClock(result, -result.now.getTimezoneOffset())
    : '';
  setText('deviceClock', text);
  $('deviceClock').hidden = !text;
};

const inRange = (value, limit) =>
  Number.isFinite(value) && Math.abs(value) <= limit;

// Validates a typed coordinate pair, naming the first field that is off.
export const parseCoordinates = (latText, lngText) => {
  const lat = Number.parseFloat(latText);
  const lng = Number.parseFloat(lngText);
  if (!inRange(lat, 90)) {
    return { error: 'Latitude must be between -90 and 90.', field: 'latInput' };
  }
  if (!inRange(lng, 180)) {
    return {
      error: 'Longitude must be between -180 and 180.',
      field: 'lngInput'
    };
  }
  return { coordinates: { lat, lng } };
};

/* ── Rendering ──────────────────────────────────────────────────────── */

// The verdict and solar noon depend on the date as well as the place, so they
// are redrawn on every tick: setText only touches the DOM when they change.
const renderSun = result => {
  const { amount, direction, detail } = describeDifference(result);
  setText('diffAmount', amount === 'In step' ? 'in step' : amount);
  setText('diffDirection', `${direction}.`);
  setText('diffDetail', detail);
  setText(
    'solarNoon',
    formatClock(zoneNoon(shownDay(result.standardTime), result.coordinates))
  );
};

// Everything that moves with the clock.
export const renderClock = result => {
  const { zone, mean, sun } = clockFaces(result);
  renderSun(result);
  const solar = formatClock(sun);
  setText('solarHm', solar.slice(0, 5));
  setText('solarSec', solar.slice(5));
  setText('solarDate', formatDate(sun));
  setText('meanTime', formatClock(mean));
  setText('zoneTime', formatClock(zone));
  setText('utcTime', formatClock(result.now));
  const title = `${solar.slice(0, 5)} apparent solar time · Exactaclock`;
  if (document.title !== title) document.title = title;
};

// Everything that only changes when the location does.
export const renderPosition = result => {
  const { timezone, coordinates, nearestCity } = result;

  setText('placeName', formatPlace(nearestCity));
  setText('zoneName', timezone.name);

  setText('zoneFull', `${timezone.name} · ${timezone.fullName}`);
  setText(
    'solarOffset',
    formatOffset(result.solarOffsetMinutes, { seconds: true })
  );
  setText('coordinates', formatCoordinates(coordinates));
};

export const renderStatus = ({ source, notice }) => {
  $('status').dataset.state = source;
  setText('statusText', STATUS_LABELS[source]);
  $('notice').hidden = !notice;
  setText('noticeText', notice);
  $('locateBtn').setAttribute(
    'aria-pressed',
    String(source === 'live' || source === 'locating')
  );
  // Dim the readouts while they still show a placeholder location.
  document.body.toggleAttribute('data-pending', source === 'locating');
};

// Mirrors the pin into the form, unless someone is typing in it.
export const fillCoordinateInputs = ({ lat, lng }) => {
  if ($('coordsForm').contains(document.activeElement)) return;
  $('latInput').value = lat.toFixed(4);
  $('lngInput').value = lng.toFixed(4);
};

/* ── Sky and drawings ───────────────────────────────────────────────── */

const MINUTE_MS = 60 * 1000;

// Skips a redraw when nothing it depends on has changed since the last one.
const changed = (() => {
  const seen = new Map();
  return (name, ...parts) => {
    const key = parts.join('|');
    if (seen.get(name) === key) return false;
    seen.set(name, key);
    return true;
  };
})();

export const renderSky = (
  { now, standardTime, coordinates },
  { preferDark = false, arcSize = sizeOf($('dayArc')) } = {}
) => {
  const altitude = getSunAltitude(now, coordinates);
  const place = `${coordinates.lat.toFixed(3)},${coordinates.lng.toFixed(3)}`;
  const day = shownDay(standardTime);

  if (changed('sky', altitude.toFixed(1), preferDark)) {
    const sky = getSky(altitude, { preferDark });
    const style = document.documentElement.style;
    style.setProperty('--sky-top', sky.top);
    style.setProperty('--sky-middle', sky.middle);
    style.setProperty('--sky-horizon', sky.horizon);
    style.setProperty('--ink', sky.ink);
    style.setProperty('--ink-soft', sky.inkSoft);
    style.setProperty('--stars', sky.stars.toFixed(2));
    $('themeColor')?.setAttribute('content', sky.top);
    setText('skyState', describeSky(altitude));
  }

  if (changed('analemma', day, place)) {
    drawAnalemma($('analemma'), day, coordinates);
  }

  const { width, height } = arcSize;
  const minute = Math.floor(now.getTime() / MINUTE_MS);
  if (changed('arc', day, place, minute, width, height)) {
    const arc = dayArc(day, coordinates);
    drawDayArc($('dayArc'), arc, now, arcSize);
    if (changed('daylight', day, place)) {
      setText(
        'daylight',
        keepUnits(
          `${describeDaylight(arc)} ${describeDayLength(day, coordinates)}`
        )
      );
    }
  }
};

// `date` is the day on screen, as the zone clock reads it.
export const renderDate = (date, { isToday }) => {
  const label = date.toLocaleDateString(undefined, {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long'
  });
  const slider = $('daySlider');
  const max = String(daysInYear(date.getUTCFullYear()) - 1);
  const value = String(dayOfYear(date));
  if (slider.max !== max) slider.max = max;
  if (slider.value !== value) slider.value = value;
  slider.setAttribute('aria-valuetext', label);
  setText('dayLabel', isToday ? `Today, ${label}` : label);
  setText('onDate', isToday ? '' : ` on ${label}`);
  $('todayBtn').hidden = isToday;
};
