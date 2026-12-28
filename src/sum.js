// The sum behind the big clock: zone clock, plus where you stand, plus the time
// of year, equals sun time.

import { formatDuration } from './format.js';

// Whole seconds that add up exactly on screen, and that stay put from one tick to
// the next: only the zone clock moves. The season term takes up the rounding.
export const sumTerms = ({ adjustmentMinutes, equationOfTimeMinutes }) => {
  const total = Math.round((adjustmentMinutes + equationOfTimeMinutes) * 60);
  const place = Math.round(adjustmentMinutes * 60);
  return { place, season: total - place, total };
};

// The clocks as they read on screen. All of them show whole seconds, a whole
// number of seconds apart, so they turn together, once a second.
export const clockFaces = result => {
  const { place, total } = sumTerms(result);
  const zone = Math.floor(result.standardTime.getTime() / 1000);
  const [mean, sun] = [place, total].map(s => new Date((zone + s) * 1000));
  return { zone: new Date(zone * 1000), mean, sun };
};

export const formatTerm = seconds =>
  `${seconds < 0 ? '−' : '+'} ${formatDuration(seconds / 60)}`;

// The shared scale of the little bars: ±50 minutes across.
export const SCALE_SECONDS = 50 * 60;

// A bar from one running total to the next, as percentages of the track.
export const barGeometry = (from, to) => {
  const at = seconds =>
    50 +
    (50 * Math.max(-SCALE_SECONDS, Math.min(SCALE_SECONDS, seconds))) /
      SCALE_SECONDS;
  return {
    left: Math.min(at(from), at(to)),
    width: Math.abs(at(to) - at(from))
  };
};
