// The colour of the page follows the real height of the sun. Pure functions:
// the view only copies the result into custom properties.

// Stops are [altitude in degrees, top, middle, horizon]. Text sits on the top
// and middle colours; the horizon colour is only ever behind decoration.
const DUSK = [
  [-18, '#04061a', '#090e2b', '#121838'],
  [-10, '#08102f', '#182052', '#38305f'],
  [-4, '#101b4a', '#33306c', '#a4516a'],
  [0, '#1a2b66', '#4d467f', '#ee8450'],
  [6, '#234080', '#525a93', '#f5ab62']
];

// From here up the sky is bright and the ink turns dark.
export const DAYLIGHT_ALTITUDE = 6;

const DAY = [
  [6, '#86b1de', '#b5cbe8', '#ffd59a'],
  [18, '#6cade6', '#a5d0f2', '#f3ead6'],
  [50, '#58a5e8', '#98ccf4', '#def0fb']
];

// For people who asked for a dark interface: a deep daytime blue instead.
const DEEP_DAY = [
  [6, '#173763', '#2a5080', '#c08a62'],
  [18, '#103f73', '#1d588f', '#6f9dc4'],
  [50, '#0d427c', '#175993', '#5b93c4']
];

const channels = hex =>
  [1, 3, 5].map(i => Number.parseInt(hex.slice(i, i + 2), 16));

const toHex = values =>
  `#${values.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

const mix = (from, to, t) => {
  const b = channels(to);
  return toHex(channels(from).map((v, i) => v + (b[i] - v) * t));
};

const sample = (stops, altitude) => {
  const next = stops.findIndex(([at]) => at >= altitude);
  if (next === 0) return stops[0].slice(1);
  if (next === -1) return stops.at(-1).slice(1);
  const [fromAt, ...from] = stops[next - 1];
  const [toAt, ...to] = stops[next];
  const t = (altitude - fromAt) / (toAt - fromAt);
  return from.map((colour, i) => mix(colour, to[i], t));
};

export const getSky = (altitude, { preferDark = false } = {}) => {
  const bright = altitude >= DAYLIGHT_ALTITUDE && !preferDark;
  const stops =
    altitude < DAYLIGHT_ALTITUDE ? DUSK : preferDark ? DEEP_DAY : DAY;
  const [top, middle, horizon] = sample(stops, altitude);
  return {
    top,
    middle,
    horizon,
    ink: bright ? '#07142e' : '#f4f3ff',
    inkSoft: bright ? '#152847' : '#dcdcf4',
    // Stars are out from the end of nautical twilight.
    stars: Math.min(1, Math.max(0, (-altitude - 6) / 8))
  };
};

// What the sky is doing, in words.
export const describeSky = altitude => {
  if (altitude >= DAYLIGHT_ALTITUDE) return 'Daylight';
  if (altitude >= -0.833) return 'The sun is low on the horizon';
  if (altitude >= -6) return 'Civil twilight';
  if (altitude >= -12) return 'Nautical twilight';
  if (altitude >= -18) return 'Astronomical twilight';
  return 'Night';
};
