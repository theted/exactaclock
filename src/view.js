import {
  dayArc,
  describeDaylight,
  drawAnalemma,
  drawDayArc
} from './charts.js';
import { dayOfYear, daysInYear } from './date.js';
import {
  formatClock,
  formatCoordinates,
  formatDate,
  formatDistance,
  formatDuration,
  formatLongitude,
  formatOffset,
  formatPlace,
  formatSolarNoon
} from './format.js';
import { describeSky, getSky } from './sky.js';
import { getSunAltitude } from './sun.js';

export const $ = id => document.getElementById(id);

// Writes only when the text actually changes, so the 4 Hz tick is cheap.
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

// Where the marker sits on the zone strip, and the filled span between it and
// the central meridian, as percentages of the strip's width.
export const stripGeometry = ratio => {
  const position = 50 + 50 * Math.max(-1, Math.min(1, ratio));
  return {
    position,
    fillStart: Math.min(50, position),
    fillSize: Math.abs(position - 50)
  };
};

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
  const total = adjustmentMinutes + equationOfTimeMinutes;

  const place = isZero(adjustmentMinutes)
    ? `You’re right on the ${meridian}, so where you stand adds nothing.`
    : `You’re ${formatDistance(distanceKm)} ${adjustmentMinutes > 0 ? 'east' : 'west'} of the ${meridian}, which puts the sun ${formatDuration(adjustmentMinutes)} ${adjustmentMinutes > 0 ? 'ahead' : 'behind'}.`;
  const season = isZero(equationOfTimeMinutes)
    ? ''
    : ` At this time of year the sun itself runs ${formatDuration(equationOfTimeMinutes)} ${equationOfTimeMinutes > 0 ? 'early' : 'late'}.`;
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
  if (deviceOffsetMinutes === timezone.offset * 60) return '';
  const difference =
    solarOffsetMinutes + equationOfTimeMinutes - deviceOffsetMinutes;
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
  setText('diffDirection', direction);
  setText('diffDetail', detail);
  setText(
    'solarNoon',
    formatSolarNoon(result.adjustmentMinutes, result.equationOfTimeMinutes)
  );
};

// Everything that moves with the clock.
export const renderClock = result => {
  const { now, exactTime, apparentTime, standardTime } = result;
  renderSun(result);
  const solar = formatClock(apparentTime);
  setText('solarHm', solar.slice(0, 5));
  setText('solarSec', solar.slice(5));
  setText('solarDate', formatDate(apparentTime));
  setText('meanTime', formatClock(exactTime));
  setText('zoneTime', formatClock(standardTime));
  setText('utcTime', formatClock(now));
  const title = `${solar.slice(0, 5)} apparent solar time · Exactaclock`;
  if (document.title !== title) document.title = title;
};

// Everything that only changes when the location does.
export const renderPosition = result => {
  const { timezone, coordinates, nearestCity, adjustmentRatio } = result;

  setText('placeName', formatPlace(nearestCity));
  setText('zoneName', timezone.name);

  const { position, fillStart, fillSize } = stripGeometry(adjustmentRatio);
  const strip = $('strip').style;
  strip.setProperty('--position', `${position}%`);
  strip.setProperty('--fill-start', `${fillStart}%`);
  strip.setProperty('--fill-size', `${fillSize}%`);
  setText('stripWest', formatLongitude(timezone.west));
  setText('stripCenter', formatLongitude(timezone.center));
  setText('stripEast', formatLongitude(timezone.east));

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

export const renderPresets = (presets, onSelect) => {
  const buttons = presets.map(preset => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'chip';
    button.textContent = preset.label;
    button.addEventListener('click', () => onSelect(preset));
    return button;
  });
  $('presets').append(...buttons);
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
  { preferDark = false } = {}
) => {
  const altitude = getSunAltitude(now, coordinates);
  const place = `${coordinates.lat.toFixed(3)},${coordinates.lng.toFixed(3)}`;
  // 12:00 UTC on the calendar day the zone clock shows.
  const day = new Date(standardTime).setUTCHours(12, 0, 0, 0);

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

  const svg = $('dayArc');
  const size = { width: svg.clientWidth, height: svg.clientHeight };
  const minute = Math.floor(now.getTime() / MINUTE_MS);
  if (changed('arc', day, place, minute, size.width, size.height)) {
    const arc = dayArc(day, coordinates);
    drawDayArc(svg, arc, now, size);
    setText('daylight', describeDaylight(arc));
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
