// The position of the sun, following NOAA's Solar Calculator (which is Meeus,
// "Astronomical Algorithms"). DOM-free. Good to a few seconds of time and about
// 0.01° between 1900 and 2100.

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;

const sin = degrees => Math.sin(degrees * RAD);
const cos = degrees => Math.cos(degrees * RAD);

const julianCentury = date => (date.getTime() / 86400000 - 10957.5) / 36525;

// The orbit and the tilted axis at an instant, in degrees.
const sunGeometry = date => {
  const t = julianCentury(date);
  const meanLongitude = 280.46646 + t * (36000.76983 + t * 0.0003032);
  const anomaly = 357.52911 + t * (35999.05029 - 0.0001537 * t);
  const eccentricity = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const centre =
    sin(anomaly) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    sin(2 * anomaly) * (0.019993 - 0.000101 * t) +
    sin(3 * anomaly) * 0.000289;
  const node = 125.04 - 1934.136 * t;
  const apparentLongitude =
    meanLongitude + centre - 0.00569 - 0.00478 * sin(node);
  const meanObliquity =
    23 +
    (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60;
  const obliquity = meanObliquity + 0.00256 * cos(node);
  return {
    meanLongitude,
    anomaly,
    eccentricity,
    centre,
    apparentLongitude,
    obliquity
  };
};

/**
 * Where the sun stands relative to the stars at an instant.
 *
 * @param {Date} date
 * @returns {{equationOfTimeMinutes: number, declination: number}} the equation
 *   of time is apparent minus mean solar time; declination is in degrees.
 */
export const getSolarCoordinates = date => {
  const { meanLongitude, anomaly, eccentricity, apparentLongitude, obliquity } =
    sunGeometry(date);
  const y = Math.tan((obliquity / 2) * RAD) ** 2;

  const equationOfTimeMinutes =
    4 *
    DEG *
    (y * sin(2 * meanLongitude) -
      2 * eccentricity * sin(anomaly) +
      4 * eccentricity * y * sin(anomaly) * cos(2 * meanLongitude) -
      0.5 * y * y * sin(4 * meanLongitude) -
      1.25 * eccentricity * eccentricity * sin(2 * anomaly));

  return {
    equationOfTimeMinutes,
    declination: Math.asin(sin(obliquity) * sin(apparentLongitude)) * DEG
  };
};

/**
 * The equation of time taken apart into its two causes.
 *
 * - orbit: the Earth moves faster when nearer the sun, so the sun runs ahead of
 *   or behind an even pace by the "equation of centre".
 * - tilt: even an evenly moving sun would not, because it travels along the
 *   ecliptic while the clock counts degrees along the equator.
 *
 * Positive means the sun is early, as in `equationOfTimeMinutes`.
 */
export const getEquationOfTimeParts = date => {
  const { centre, apparentLongitude, obliquity } = sunGeometry(date);
  const rightAscension =
    Math.atan2(
      cos(obliquity) * sin(apparentLongitude),
      cos(apparentLongitude)
    ) * DEG;
  // The two angles are within 3° of each other, but may straddle 0°/360°.
  const reduction =
    ((((apparentLongitude - rightAscension + 180) % 360) + 360) % 360) - 180;
  return { orbitMinutes: -4 * centre, tiltMinutes: 4 * reduction };
};

const MS_PER_MINUTE = 60 * 1000;
const MS_PER_DAY = 24 * 60 * MS_PER_MINUTE;
// The sun's upper edge touches the horizon when its centre is this far below
// it: 34' of refraction plus 16' of solar radius.
export const HORIZON_ALTITUDE = -0.833;

// Where the sun's centre is in the sky, in degrees: altitude above the horizon,
// and azimuth from north through east.
export const getSunPosition = (date, { lat, lng }) => {
  const { equationOfTimeMinutes, declination } = getSolarCoordinates(date);
  const utcMinutes = (date.getTime() % MS_PER_DAY) / MS_PER_MINUTE;
  const hourAngle = (utcMinutes + equationOfTimeMinutes + 4 * lng) / 4 - 180;
  const up =
    sin(lat) * sin(declination) + cos(lat) * cos(declination) * cos(hourAngle);
  const north =
    cos(lat) * sin(declination) - sin(lat) * cos(declination) * cos(hourAngle);
  const east = -cos(declination) * sin(hourAngle);
  return {
    altitude: Math.asin(Math.min(1, Math.max(-1, up))) * DEG,
    azimuth: (Math.atan2(east, north) * DEG + 360) % 360
  };
};

export const getSunAltitude = (date, coordinates) =>
  getSunPosition(date, coordinates).altitude;

// Degrees of hour angle between noon and sunrise. 0 means the sun stays down
// all day, 180 that it never sets.
const halfDayArc = (lat, declination) => {
  const cosine =
    (sin(HORIZON_ALTITUDE) - sin(lat) * sin(declination)) /
    (cos(lat) * cos(declination));
  return Math.acos(Math.min(1, Math.max(-1, cosine))) * DEG;
};

/**
 * Solar noon, sunrise and sunset for one day at one place.
 *
 * @param {number} noonUtc epoch milliseconds of 12:00 UTC on the calendar day
 * @param {{lat: number, lng: number}} coordinates
 * @returns {{noon: Date, sunrise: Date?, sunset: Date?, noonAltitude: number,
 *   polar: 'day' | 'night' | null}}
 */
export const getSunEvents = (noonUtc, coordinates) => {
  const meanNoon = noonUtc - coordinates.lng * 4 * MS_PER_MINUTE;
  const transit = instant =>
    new Date(
      meanNoon -
        getSolarCoordinates(instant).equationOfTimeMinutes * MS_PER_MINUTE
    );
  const noon = transit(transit(new Date(meanNoon)));
  const arc = halfDayArc(
    coordinates.lat,
    getSolarCoordinates(noon).declination
  );
  const polar = arc === 0 ? 'night' : arc === 180 ? 'day' : null;

  // Refine once, with the sun's position at the event rather than at noon.
  const event = direction => {
    const guess = new Date(
      noon.getTime() + direction * arc * 4 * MS_PER_MINUTE
    );
    const refined = halfDayArc(
      coordinates.lat,
      getSolarCoordinates(guess).declination
    );
    return new Date(
      transit(guess).getTime() + direction * refined * 4 * MS_PER_MINUTE
    );
  };

  return {
    noon,
    sunrise: polar ? null : event(-1),
    sunset: polar ? null : event(1),
    noonAltitude: getSunAltitude(noon, coordinates),
    polar
  };
};
