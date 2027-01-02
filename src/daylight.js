// How long the day is, and where that is heading. DOM-free.

import { formatDuration } from './format.js';
import { getSunEvents } from './sun.js';

const MS_PER_MINUTE = 60 * 1000;
const MS_PER_DAY = 24 * 60 * MS_PER_MINUTE;
const DAYS_PER_YEAR = 366;

// Minutes from sunrise to sunset. `day` is 12:00 UTC of the calendar day.
export const dayLength = (day, coordinates) => {
  const { polar, sunrise, sunset } = getSunEvents(day, coordinates);
  if (polar) return polar === 'day' ? 24 * 60 : 0;
  return (sunset - sunrise) / MS_PER_MINUTE;
};

// The next day on which the sun is no longer up, or down, all day long.
export const endOfPolar = (day, coordinates) => {
  const { polar } = getSunEvents(day, coordinates);
  if (!polar) return null;
  for (let i = 1; i <= DAYS_PER_YEAR; i += 1) {
    const next = day + i * MS_PER_DAY;
    if (getSunEvents(next, coordinates).polar !== polar) return next;
  }
  return null;
};

// The last day before this one on which the days stopped getting shorter (or
// longer) and turned.
const lastTurn = (day, coordinates, isGrowing) => {
  let turn = { day, length: dayLength(day, coordinates) };
  for (let i = 1; i <= DAYS_PER_YEAR; i += 1) {
    const before = day - i * MS_PER_DAY;
    const length = dayLength(before, coordinates);
    if (isGrowing ? length >= turn.length : length <= turn.length) break;
    turn = { day: before, length };
  }
  return turn;
};

// Near the equator the days turn four times a year, so a day on which they do
// isn't always the longest or the shortest. This looks half a year both ways.
const isExtreme = ({ day, length }, coordinates, isShortest) => {
  for (let i = 1; i <= DAYS_PER_YEAR / 2; i += 1) {
    for (const other of [day - i * MS_PER_DAY, day + i * MS_PER_DAY]) {
      const difference = dayLength(other, coordinates) - length;
      if (isShortest ? difference < 0 : difference > 0) return false;
    }
  }
  return true;
};

export const dayLengthTrend = (day, coordinates) => {
  const [before, length, after] = [-1, 0, 1].map(i =>
    dayLength(day + i * MS_PER_DAY, coordinates)
  );
  const change = length - before;
  const turning =
    change < 0 && after > length
      ? 'shortest'
      : change > 0 && after < length
        ? 'longest'
        : null;
  const isGrowing = change > 0;
  const last = lastTurn(day, coordinates, isGrowing);
  return {
    length,
    before,
    change,
    turn:
      turning && isExtreme({ day, length }, coordinates, turning === 'shortest')
        ? turning
        : null,
    // Null when the last turn wasn't the shortest (or longest) day.
    sinceTurn: isExtreme(last, coordinates, isGrowing)
      ? length - last.length
      : null
  };
};

// "7 h 5 min", "42 min", and with seconds below ten minutes, where they count.
export const formatSpan = minutes => {
  const total = Math.abs(minutes);
  if (total < 10) return formatDuration(total);
  const whole = Math.round(total);
  const hours = Math.floor(whole / 60);
  return [hours && `${hours} h`, (whole % 60 || !hours) && `${whole % 60} min`]
    .filter(Boolean)
    .join(' ');
};

export const formatDay = day =>
  new Date(day).toLocaleDateString(undefined, {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long'
  });

// The day's length and whether the light is coming or going, in a sentence.
export const describeDayLength = (day, coordinates) => {
  const { polar } = getSunEvents(day, coordinates);
  if (polar) {
    const end = endOfPolar(day, coordinates);
    if (end === null) return '';
    return polar === 'night'
      ? `It is back on ${formatDay(end)}.`
      : `It next sets on ${formatDay(end)}.`;
  }
  const { length, before, change, turn, sinceTurn } = dayLengthTrend(
    day,
    coordinates
  );
  const light = `${formatSpan(length)} of daylight`;
  if (turn) return `${light}, the ${turn} day of the year.`;
  if (before === 0) return `${light}, the first after the polar night.`;
  if (before === 24 * 60)
    return `${light}, with the first sunset after the midnight sun.`;
  if (Math.round(change * 60) === 0) {
    return `${light}, as long as the day before.`;
  }
  const isGrowing = change > 0;
  const more = isGrowing ? 'more' : 'less';
  const first = `${light}, ${formatSpan(change)} ${more} than the day before`;
  if (sinceTurn === null) return `${first}.`;
  const turned = length - sinceTurn;
  if (turned <= 0 || turned >= 24 * 60) return `${first}.`;
  return `${first} and ${formatSpan(sinceTurn)} ${more} than on the ${isGrowing ? 'shortest' : 'longest'} day.`;
};
