// Nautical time zones: 15° of longitude per hour, centred on each meridian
// that is a multiple of 15°. UTC-12 and UTC+12 are half-width because the
// antimeridian splits them.
export const DEGREES_PER_HOUR = 15;
export const MINUTES_PER_DEGREE = 4; // 60 min / 15°
export const MAX_ADJUSTMENT_MINUTES = 30; // half a zone

const ZONE_NAMES = {
  '-12': 'International Date Line West',
  '-11': 'Niue Time',
  '-10': 'Hawaii-Aleutian Standard Time',
  '-9': 'Alaska Standard Time',
  '-8': 'Pacific Standard Time',
  '-7': 'Mountain Standard Time',
  '-6': 'Central Standard Time',
  '-5': 'Eastern Standard Time',
  '-4': 'Atlantic Standard Time',
  '-3': 'Argentina Standard Time',
  '-2': 'South Georgia Time',
  '-1': 'Azores Standard Time',
  0: 'Greenwich Mean Time',
  1: 'Central European Time',
  2: 'Eastern European Time',
  3: 'Moscow Standard Time',
  4: 'Gulf Standard Time',
  5: 'Pakistan Standard Time',
  6: 'Bangladesh Standard Time',
  7: 'Indochina Time',
  8: 'China Standard Time',
  9: 'Japan Standard Time',
  10: 'Australian Eastern Standard Time',
  11: 'Solomon Islands Time',
  12: 'New Zealand Standard Time'
};

const clampLongitude = lng => Math.min(180, Math.max(-180, lng));

// Derived rather than hand-written so the boundaries can never drift out of
// sync with the offsets they represent.
const buildTimezone = offset => {
  const center = offset * DEGREES_PER_HOUR;
  return {
    name: `UTC${offset < 0 ? '-' : '+'}${Math.abs(offset)}`,
    fullName: ZONE_NAMES[offset],
    offset,
    center,
    west: clampLongitude(center - DEGREES_PER_HOUR / 2),
    east: clampLongitude(center + DEGREES_PER_HOUR / 2)
  };
};

export const TIMEZONES = Array.from({ length: 25 }, (_, i) =>
  buildTimezone(i - 12)
);

// Every meridian where the nominal zone changes, used to draw the map overlay.
export const ZONE_BOUNDARIES = TIMEZONES.slice(1).map(zone => zone.west);

// A small reference set of major cities, used for "nearest city" readouts.
// Latitude matters here even though it does not affect solar time.
export const CITIES = [
  { name: 'Aarhus', country: 'Denmark', lat: 56.1629, lng: 10.2039 },
  { name: 'Auckland', country: 'New Zealand', lat: -36.8485, lng: 174.7633 },
  { name: 'Bangkok', country: 'Thailand', lat: 13.7563, lng: 100.5018 },
  { name: 'Beijing', country: 'China', lat: 39.9042, lng: 116.4074 },
  { name: 'Berlin', country: 'Germany', lat: 52.52, lng: 13.405 },
  { name: 'Bogotá', country: 'Colombia', lat: 4.711, lng: -74.0721 },
  { name: 'Buenos Aires', country: 'Argentina', lat: -34.6037, lng: -58.3816 },
  { name: 'Cairo', country: 'Egypt', lat: 30.0444, lng: 31.2357 },
  { name: 'Cape Town', country: 'South Africa', lat: -33.9249, lng: 18.4241 },
  { name: 'Chicago', country: 'United States', lat: 41.8781, lng: -87.6298 },
  { name: 'Copenhagen', country: 'Denmark', lat: 55.6761, lng: 12.5683 },
  { name: 'Delhi', country: 'India', lat: 28.6139, lng: 77.209 },
  { name: 'Dhaka', country: 'Bangladesh', lat: 23.8103, lng: 90.4125 },
  { name: 'Dubai', country: 'UAE', lat: 25.2048, lng: 55.2708 },
  { name: 'Dublin', country: 'Ireland', lat: 53.3498, lng: -6.2603 },
  { name: 'Edinburgh', country: 'United Kingdom', lat: 55.9533, lng: -3.1883 },
  { name: 'Gdańsk', country: 'Poland', lat: 54.352, lng: 18.6466 },
  { name: 'Göteborg', country: 'Sweden', lat: 57.7089, lng: 11.9746 },
  { name: 'Halmstad', country: 'Sweden', lat: 56.6745, lng: 12.8578 },
  { name: 'Hamburg', country: 'Germany', lat: 53.5511, lng: 9.9937 },
  { name: 'Helsingborg', country: 'Sweden', lat: 56.0465, lng: 12.6945 },
  { name: 'Helsinki', country: 'Finland', lat: 60.1699, lng: 24.9384 },
  { name: 'Honolulu', country: 'United States', lat: 21.3069, lng: -157.8583 },
  { name: 'Istanbul', country: 'Türkiye', lat: 41.0082, lng: 28.9784 },
  { name: 'Jakarta', country: 'Indonesia', lat: -6.2088, lng: 106.8456 },
  {
    name: 'Johannesburg',
    country: 'South Africa',
    lat: -26.2041,
    lng: 28.0473
  },
  { name: 'Jönköping', country: 'Sweden', lat: 57.7826, lng: 14.1618 },
  { name: 'Kalmar', country: 'Sweden', lat: 56.6634, lng: 16.3568 },
  { name: 'Karachi', country: 'Pakistan', lat: 24.8607, lng: 67.0011 },
  { name: 'Karlskrona', country: 'Sweden', lat: 56.1612, lng: 15.5869 },
  { name: 'Kiruna', country: 'Sweden', lat: 67.8558, lng: 20.2253 },
  { name: 'Kristianstad', country: 'Sweden', lat: 56.0294, lng: 14.1567 },
  { name: 'Kyiv', country: 'Ukraine', lat: 50.4501, lng: 30.5234 },
  { name: 'Lagos', country: 'Nigeria', lat: 6.5244, lng: 3.3792 },
  { name: 'Lima', country: 'Peru', lat: -12.0464, lng: -77.0428 },
  { name: 'Linköping', country: 'Sweden', lat: 58.4108, lng: 15.6214 },
  { name: 'Lisbon', country: 'Portugal', lat: 38.7223, lng: -9.1393 },
  { name: 'London', country: 'United Kingdom', lat: 51.5074, lng: -0.1278 },
  {
    name: 'Los Angeles',
    country: 'United States',
    lat: 34.0522,
    lng: -118.2437
  },
  { name: 'Lund', country: 'Sweden', lat: 55.7047, lng: 13.191 },
  { name: 'Madrid', country: 'Spain', lat: 40.4168, lng: -3.7038 },
  { name: 'Malmö', country: 'Sweden', lat: 55.605, lng: 13.0038 },
  { name: 'Manila', country: 'Philippines', lat: 14.5995, lng: 120.9842 },
  { name: 'Mexico City', country: 'Mexico', lat: 19.4326, lng: -99.1332 },
  { name: 'Moscow', country: 'Russia', lat: 55.7558, lng: 37.6173 },
  { name: 'Mumbai', country: 'India', lat: 19.076, lng: 72.8777 },
  { name: 'Nairobi', country: 'Kenya', lat: -1.2921, lng: 36.8219 },
  { name: 'New York', country: 'United States', lat: 40.7128, lng: -74.006 },
  { name: 'Oslo', country: 'Norway', lat: 59.9139, lng: 10.7522 },
  { name: 'Paris', country: 'France', lat: 48.8566, lng: 2.3522 },
  { name: 'Reykjavík', country: 'Iceland', lat: 64.1466, lng: -21.9426 },
  { name: 'Riga', country: 'Latvia', lat: 56.9496, lng: 24.1052 },
  { name: 'Rio de Janeiro', country: 'Brazil', lat: -22.9068, lng: -43.1729 },
  { name: 'Rome', country: 'Italy', lat: 41.9028, lng: 12.4964 },
  {
    name: 'San Francisco',
    country: 'United States',
    lat: 37.7749,
    lng: -122.4194
  },
  { name: 'Santiago', country: 'Chile', lat: -33.4489, lng: -70.6693 },
  { name: 'São Paulo', country: 'Brazil', lat: -23.5505, lng: -46.6333 },
  { name: 'Seoul', country: 'South Korea', lat: 37.5665, lng: 126.978 },
  { name: 'Shanghai', country: 'China', lat: 31.2304, lng: 121.4737 },
  { name: 'Singapore', country: 'Singapore', lat: 1.3521, lng: 103.8198 },
  { name: 'Stockholm', country: 'Sweden', lat: 59.3293, lng: 18.0686 },
  { name: 'Sydney', country: 'Australia', lat: -33.8688, lng: 151.2093 },
  { name: 'Tallinn', country: 'Estonia', lat: 59.437, lng: 24.7536 },
  { name: 'Tehran', country: 'Iran', lat: 35.6892, lng: 51.389 },
  { name: 'Tokyo', country: 'Japan', lat: 35.6762, lng: 139.6503 },
  { name: 'Toronto', country: 'Canada', lat: 43.6532, lng: -79.3832 },
  { name: 'Tromsø', country: 'Norway', lat: 69.6492, lng: 18.9553 },
  { name: 'Trondheim', country: 'Norway', lat: 63.4305, lng: 10.3951 },
  { name: 'Vancouver', country: 'Canada', lat: 49.2827, lng: -123.1207 },
  { name: 'Växjö', country: 'Sweden', lat: 56.8777, lng: 14.8091 },
  { name: 'Vienna', country: 'Austria', lat: 48.2082, lng: 16.3738 },
  { name: 'Vilnius', country: 'Lithuania', lat: 54.6872, lng: 25.2797 },
  { name: 'Visby', country: 'Sweden', lat: 57.6348, lng: 18.2948 },
  { name: 'Warsaw', country: 'Poland', lat: 52.2297, lng: 21.0122 }
];

// Null Island is nobody's city, so it is not in the nearest-city list.
const NULL_ISLAND = { name: 'Null Island', lat: 0, lng: 0 };

// The one-tap places. Each name is paired with its IANA zone, and only places
// whose real standard time matches their 15° zone are listed (there is a test):
// Bergen, Amsterdam, Turku and Reykjavík would not.
const toPlace = ([label, timeZone]) => {
  const { lat, lng } = CITIES.find(city => city.name === label) ?? NULL_ISLAND;
  return { label, lat, lng, timeZone };
};

export const PLACE_GROUPS = [
  {
    label: 'Southern Sweden',
    places: [
      ['Göteborg', 'Europe/Stockholm'],
      ['Helsingborg', 'Europe/Stockholm'],
      ['Halmstad', 'Europe/Stockholm'],
      ['Malmö', 'Europe/Stockholm'],
      ['Lund', 'Europe/Stockholm'],
      ['Kristianstad', 'Europe/Stockholm'],
      ['Jönköping', 'Europe/Stockholm'],
      ['Växjö', 'Europe/Stockholm'],
      ['Karlskrona', 'Europe/Stockholm'],
      ['Linköping', 'Europe/Stockholm'],
      ['Kalmar', 'Europe/Stockholm'],
      ['Visby', 'Europe/Stockholm']
    ]
  },
  {
    label: 'Northern Europe',
    places: [
      ['Stockholm', 'Europe/Stockholm'],
      ['Kiruna', 'Europe/Stockholm'],
      ['Tromsø', 'Europe/Oslo'],
      ['Trondheim', 'Europe/Oslo'],
      ['Oslo', 'Europe/Oslo'],
      ['Aarhus', 'Europe/Copenhagen'],
      ['Copenhagen', 'Europe/Copenhagen'],
      ['Hamburg', 'Europe/Berlin'],
      ['Berlin', 'Europe/Berlin'],
      ['Gdańsk', 'Europe/Warsaw'],
      ['Helsinki', 'Europe/Helsinki'],
      ['Tallinn', 'Europe/Tallinn'],
      ['Riga', 'Europe/Riga'],
      ['Vilnius', 'Europe/Vilnius'],
      ['Edinburgh', 'Europe/London'],
      ['Dublin', 'Europe/Dublin'],
      ['London', 'Europe/London']
    ]
  },
  {
    label: 'Further away',
    places: [
      ['New York', 'America/New_York'],
      ['Tokyo', 'Asia/Tokyo'],
      ['Sydney', 'Australia/Sydney'],
      ['Null Island', 'Etc/UTC']
    ]
  }
].map(({ label, places }) => ({ label, places: places.map(toPlace) }));

export const PRESET_LOCATIONS = PLACE_GROUPS.flatMap(group => group.places);

export const DEFAULT_LOCATION = { lat: 51.4779, lng: -0.0015 }; // Royal Observatory
