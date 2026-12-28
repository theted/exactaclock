// A horizontal sundial for one spot on Earth. Pure geometry, in millimetres on
// paper; sundial-view.js draws it.
//
// The style, the edge whose shadow tells the time, lies in the meridian plane
// and points at the celestial pole, so it is parallel to the Earth's axis. The
// sun turns round that axis by 15° an hour, and the hour line for an hour angle
// H is where the plane through the style, turned by H, meets the plate:
//
//   tan(angle from the noon line) = sin(latitude) · tan(H)
//
// On the plate, y runs from the foot of the gnomon towards the pole and x to the
// right of that. North of the equator x is east and the hours run clockwise;
// south of it x is west and they run the other way.

import { getSolarCoordinates } from './sun.js';

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;
const sin = degrees => Math.sin(degrees * RAD);
const cos = degrees => Math.cos(degrees * RAD);
const tan = degrees => Math.tan(degrees * RAD);

const OBLIQUITY = 23.44;
// The sun's upper edge is on the horizon with its centre this far below it.
const HORIZON_ALTITUDE = -0.833;

/* ── The three formulas ─────────────────────────────────────────────── */

/**
 * Angle between an hour line and the noon line, in degrees from -180 to 180,
 * positive after noon.
 */
export const hourLineAngle = (latitude, hourAngle) =>
  Math.atan2(sin(Math.abs(latitude)) * sin(hourAngle), cos(hourAngle)) * DEG;

/**
 * The sun's hour angle when a dial's number is right. `offsetMinutes` is how far
 * that clock is ahead of UTC; the difference from the longitude is what turns
 * the whole dial a little. The equation of time stays out of it: it changes
 * through the year, and the lines can't.
 */
export const hourAngleAt = (hour, longitude, offsetMinutes) =>
  (hour - 12) * 15 + longitude - offsetMinutes / 4;

// The largest hour angle the sun has above the horizon, on the longest day.
export const longestHalfDay = latitude => {
  const lat = Math.min(89.99, Math.abs(latitude));
  const cosine =
    (sin(HORIZON_ALTITUDE) - sin(lat) * sin(OBLIQUITY)) /
    (cos(lat) * cos(OBLIQUITY));
  return Math.acos(Math.min(1, Math.max(-1, cosine))) * DEG;
};

/* ── The gnomon ─────────────────────────────────────────────────────── */

const STYLE_LENGTH = 70;
// Near the equator the style lies almost flat and the hour lines run together.
// There it is lifted off the plate, far enough to keep them apart: at this many
// mm along the plate, the 45° line is at least LIFTED_SPREAD mm out.
const LIFTED_AT = 50;
const LIFTED_SPREAD = 24;
// Near the poles the style stands almost upright and needs a foot to glue.
const SHORTEST_FOOT = 35;

/**
 * Side view of the gnomon, `y` along the plate and `z` up: the style runs from
 * `start` to `tip`, and the foot from 0 to `foot`.
 */
export const gnomonFor = latitude => {
  const lat = Math.min(90, Math.abs(latitude));
  const lift = Math.max(0, (LIFTED_SPREAD - LIFTED_AT * sin(lat)) / cos(lat));
  const reach = STYLE_LENGTH * cos(lat);
  return {
    angle: lat,
    start: { y: 0, z: lift },
    tip: { y: reach, z: lift + STYLE_LENGTH * sin(lat) },
    foot: Math.max(SHORTEST_FOOT, reach)
  };
};

/* ── The plate ──────────────────────────────────────────────────────── */

// The dial fills a rectangle; hour lines end on its inner frame, with the
// minute marks and then the numbers outside that.
export const PLATE = { width: 190, height: 138, inset: 15 };
const FOOT_GAP = 16;
// A line with less than this on the plate is no use to anyone: near the equator
// the first and last hours run off its sides.
const SHORTEST_LINE = 24;
// Nor is one that grazes the side of the frame at a slant finer than this.
const LEAST_SLANT = 0.17;

// How much of the plate lies behind the gnomon's foot: more where the sun is up
// for longer than half a day, because that is where those hours fall.
const behind = latitude => {
  if (gnomonFor(latitude).start.z > 0) return 34;
  const widest = Math.abs(hourLineAngle(latitude, longestHalfDay(latitude)));
  return 34 + Math.min(1, Math.max(0, (widest - 95) / 60)) * 30;
};

// Where a ray leaves a rectangle, as a distance along it, or null.
const exitFrom = ({ from, direction }, box) => {
  const along = (origin, step, low, high) => {
    if (Math.abs(step) < 1e-12) {
      return origin >= low && origin <= high ? [-Infinity, Infinity] : null;
    }
    return [(low - origin) / step, (high - origin) / step].sort(
      (a, b) => a - b
    );
  };
  const spans = [
    along(from.x, direction.x, box.left, box.right),
    along(from.y, direction.y, box.bottom, box.top)
  ];
  if (spans.includes(null)) return null;
  const enter = Math.max(0, spans[0][0], spans[1][0]);
  const leave = Math.min(spans[0][1], spans[1][1]);
  return leave > enter ? leave : null;
};

/**
 * Everything on the plate.
 *
 * @param {{lat: number, lng: number}} coordinates
 * @param {number} offsetMinutes how far the clock on the dial is ahead of UTC;
 *   4 × the longitude gives a dial that shows sun time
 */
export const createDial = ({ lat, lng }, offsetMinutes) => {
  const gnomon = gnomonFor(lat);
  const back = behind(lat);
  const side = lat < 0 ? -1 : 1;
  const frame = {
    left: PLATE.inset - PLATE.width / 2,
    right: PLATE.width / 2 - PLATE.inset,
    bottom: PLATE.inset - back,
    top: PLATE.height - back - PLATE.inset
  };
  const grown = by => ({
    left: frame.left - by,
    right: frame.right + by,
    bottom: frame.bottom - by,
    top: frame.top + by
  });

  // Every hour line starts where the line of the style meets the plate. With the
  // style lifted that is behind the gnomon, and near the equator so far behind
  // that it is off the plate: there each line starts level with the foot.
  const { z: lift } = gnomon.start;
  const centre = lift === 0 ? 0 : -lift / Math.max(1e-9, tan(gnomon.angle));
  const hasCentre = centre > frame.bottom;
  const ray = hourAngle => {
    const angle = hourLineAngle(lat, hourAngle);
    const direction = { x: side * sin(angle), y: cos(angle) };
    if (hasCentre) return { from: { x: 0, y: centre }, direction };
    if (Math.abs(hourAngle) > 89) return null;
    return {
      from: { x: side * lift * cos(lat) * tan(hourAngle), y: 0 },
      direction
    };
  };
  const at = ({ from, direction }, distance) => ({
    x: from.x + direction.x * distance,
    y: from.y + direction.y * distance
  });

  const mark = hour => {
    const hourAngle = hourAngleAt(hour, lng, offsetMinutes);
    const line = ray(hourAngle);
    const exit = by => (line ? exitFrom(line, grown(by)) : null);
    const start = hasCentre ? FOOT_GAP : 0;
    if (exit(0) === null || exit(0) - start < SHORTEST_LINE) return null;
    const isAtSide = Math.abs(at(line, exit(0)).x) > frame.right - 1e-6;
    if (isAtSide && Math.abs(line.direction.x) < LEAST_SLANT) return null;
    return {
      hour,
      hourAngle,
      from: at(line, start),
      edge: at(line, exit(0)),
      outside: by => at(line, exit(by))
    };
  };

  const longest = longestHalfDay(lat);
  const isUp = hour =>
    Math.abs(hourAngleAt(hour, lng, offsetMinutes)) <= Math.min(180, longest);
  // Hour 12 of the clock is within a day of noon by the sun, always.
  const noonHour = 12 - (lng - offsetMinutes / 4) / 15;
  const first = Math.ceil((noonHour - 12) * 12);
  const marks = Array.from({ length: 24 * 12 }, (_, i) => first + i)
    .map(twelfth => twelfth / 12)
    .filter(isUp)
    .map(mark)
    .filter(Boolean);

  const hours = marks
    .filter(({ hour }) => Number.isInteger(hour))
    .map(entry => ({
      ...entry,
      name: String(((entry.hour % 24) + 24) % 24),
      number: entry.outside(8.5)
    }));

  return {
    latitude: lat,
    longitude: lng,
    offsetMinutes,
    side,
    back,
    frame,
    gnomon,
    hours,
    marks,
    markAt: mark,
    noon: mark(noonHour)
  };
};

/* ── The shadow ─────────────────────────────────────────────────────── */

/**
 * The gnomon's shadow on the plate, as corners in order: foot, start of the
 * style, tip of the style, end of the foot. The style's shadow, between the
 * second and the third, is the edge that tells the time. Null when the sun is
 * down.
 *
 * @param {object} dial from createDial
 * @param {{altitude: number, azimuth: number}} sun in degrees, azimuth from
 *   north through east
 */
export const gnomonShadow = ({ gnomon, side }, { altitude, azimuth }) => {
  if (altitude <= 0) return null;
  const length = 1 / tan(altitude);
  // The shadow of a point falls away from the sun. South of the equator the
  // plate is seen turned half round.
  const x = -side * sin(azimuth) * length;
  const y = -side * cos(azimuth) * length;
  const cast = point => ({ x: x * point.z, y: point.y + y * point.z });
  return [
    { x: 0, y: 0 },
    cast(gnomon.start),
    cast(gnomon.tip),
    { x: 0, y: gnomon.foot }
  ];
};

/* ── What the lines leave out ───────────────────────────────────────── */

const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Minutes to add to the dial to get the clock, for each day of a year.
export const correctionYear = year => {
  const start = Date.UTC(year, 0, 1, 12);
  const days = (Date.UTC(year + 1, 0, 1, 12) - start) / MS_PER_DAY;
  return Array.from({ length: days }, (_, day) => {
    const date = new Date(start + day * MS_PER_DAY);
    return { date, minutes: -getSolarCoordinates(date).equationOfTimeMinutes };
  });
};

// The four days a year on which the correction turns round.
export const turningDays = corrections =>
  corrections.filter(({ minutes }, i) => {
    const before = corrections[i - 1];
    const after = corrections[i + 1];
    return (
      before &&
      after &&
      Math.sign(minutes - before.minutes) !== Math.sign(after.minutes - minutes)
    );
  });
