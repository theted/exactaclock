// The sum behind the big clock: zone clock, plus where you stand, plus the time
// of year, equals sun time.

import { formatDuration } from './format.js';

// Whole seconds that add up exactly on screen. The clocks show whole seconds,
// so the season term takes up the rounding.
export const sumTerms = ({ standardTime, apparentTime, adjustmentMinutes }) => {
  const seconds = date => Math.floor(date.getTime() / 1000);
  const total = seconds(apparentTime) - seconds(standardTime);
  const place = Math.round(adjustmentMinutes * 60);
  return { place, season: total - place, total };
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
