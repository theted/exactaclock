// Looking at another day keeps the time of day, so only whole days move.

const DAY_MS = 24 * 60 * 60 * 1000;

// Zero-based, read from the date's UTC fields.
export const dayOfYear = date =>
  Math.floor((date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 1)) / DAY_MS);

export const daysInYear = year =>
  (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / DAY_MS;

// How many days to move so that `today` lands on day `index` of its year.
export const shiftToDay = (today, index) => index - dayOfYear(today);

export const addDays = (date, days) => new Date(date.getTime() + days * DAY_MS);
