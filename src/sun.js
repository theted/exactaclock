// The position of the sun, following NOAA's Solar Calculator (which is Meeus,
// "Astronomical Algorithms"). DOM-free. Good to a few seconds of time and about
// 0.01° between 1900 and 2100.

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;

const sin = degrees => Math.sin(degrees * RAD);
const cos = degrees => Math.cos(degrees * RAD);

const julianCentury = date => (date.getTime() / 86400000 - 10957.5) / 36525;

/**
 * Where the sun stands relative to the stars at an instant.
 *
 * @param {Date} date
 * @returns {{equationOfTimeMinutes: number, declination: number}} the equation
 *   of time is apparent minus mean solar time; declination is in degrees.
 */
export const getSolarCoordinates = date => {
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
