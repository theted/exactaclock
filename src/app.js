import { DEFAULT_LOCATION, PRESET_LOCATIONS } from './constants.js';
import { addDays, shiftToDay } from './date.js';
import { getExactTime } from './exactaclock.js';
import { createLocator, hasLocationPermission } from './geolocation.js';
import { createDrawings, renderSum } from './ground-view.js';
import { loadLeaflet } from './leaflet.js';
import { createMap } from './map.js';
import { createPlacesView } from './places-view.js';
import { sumTerms } from './sum.js';
import { createSundial } from './sundial-view.js';
import { createTicker } from './ticker.js';
import {
  $,
  fillCoordinateInputs,
  parseCoordinates,
  renderClock,
  renderDate,
  renderDeviceClock,
  renderPosition,
  renderSky,
  renderStatus,
  shownDay,
  sizeOf
} from './view.js';

// Movement smaller than this is GPS jitter, not travel (~110 m).
const MOVEMENT_THRESHOLD_DEGREES = 0.001;

// `source` is one of: idle, locating, live, manual, error.
const state = { location: DEFAULT_LOCATION, source: 'idle', notice: '' };

const hasMoved = ({ lat, lng }) =>
  Math.abs(lat - state.location.lat) > MOVEMENT_THRESHOLD_DEGREES ||
  Math.abs(lng - state.location.lng) > MOVEMENT_THRESHOLD_DEGREES;

let map = null;
let renderPlaces = null;
let renderDrawings = null;
let renderSundial = null;
// Whole days between today and the day on screen.
let dayShift = 0;
const exactTime = () =>
  getExactTime(state.location, addDays(new Date(), dayShift));
const darkScheme = window.matchMedia('(prefers-color-scheme: dark)');

// Everything that moves with time: the clock, the sky and the drawings.
const tick = () => {
  // Sizes first: reading them after a write would make the browser lay the
  // page out twice.
  const arcSize = sizeOf($('dayArc'));
  const rulerWidth = sizeOf($('ruler')).width;
  const result = exactTime();
  renderClock(result);
  renderDate(result.standardTime, { isToday: dayShift === 0 });
  // Only where the visitor is standing does their own clock mean anything.
  renderDeviceClock(result, { isHere: state.source === 'live' });
  renderSky(result, { preferDark: darkScheme.matches, arcSize });
  const day = shownDay(result.standardTime);
  renderSum(result);
  renderPlaces({
    day,
    coordinates: result.coordinates,
    now: result.standardTime,
    width: rulerWidth
  });
  renderDrawings({ result, day });
  renderSundial({ result, day, isHere: state.source === 'live' });
};

const setStatus = (source, notice = '') => {
  Object.assign(state, { source, notice });
  renderStatus(state);
  map?.setLive(source === 'live');
};

const setLocation = (location, options) => {
  state.location = location;
  map?.setLocation(location, options);
  fillCoordinateInputs(location);
  renderPosition(exactTime());
  tick();
};

const locator = createLocator({
  onPosition: coordinates => {
    const firstFix = state.source !== 'live';
    if (firstFix || hasMoved(coordinates)) {
      setLocation(coordinates, { recenter: true });
    }
    if (firstFix) setStatus('live');
  },
  // The clock keeps running wherever the pin already is; the notice says why
  // and how to move on.
  onError: reason => {
    const next =
      state.location === DEFAULT_LOCATION
        ? 'Showing Greenwich for now — pick any spot on the map instead.'
        : 'Pick any spot on the map instead.';
    setStatus('error', `${reason} ${next}`);
  }
});

const locate = () => {
  setStatus('locating');
  locator.start();
};

// Any hands-on choice of place stops GPS tracking — no mode switch needed.
const pick = (coordinates, options) => {
  locator.stop();
  setStatus('manual');
  setLocation(coordinates, options);
  $('mapHint').hidden = true;
};

const submitCoordinates = event => {
  event.preventDefault();
  const { coordinates, error, field } = parseCoordinates(
    $('latInput').value,
    $('lngInput').value
  );
  $('coordsError').textContent = error ?? '';
  if (error) {
    $(field).focus();
    return;
  }
  pick(coordinates, { recenter: true });
};

const pickDay = event => {
  const today = getExactTime(state.location).standardTime;
  dayShift = shiftToDay(today, Number(event.target.value));
  tick();
};

const backToToday = () => {
  dayShift = 0;
  tick();
  $('daySlider').focus();
};

const showMap = async () => {
  try {
    await loadLeaflet();
    map = createMap($('map'), {
      center: state.location,
      onPick: pick,
      places: PRESET_LOCATIONS
    });
    map.setLocation(state.location);
    map.setLive(state.source === 'live');
  } catch {
    $('mapPanel').dataset.offline = '';
  }
};

// Its tiles are most of what the page weighs, and the first screen is the clock:
// they wait for the first scroll, which every way to the map begins with. The
// library itself comes once the page has settled.
const showMapOnScroll = () => {
  if (window.scrollY > 0) showMap();
  else window.addEventListener('scroll', showMap, { once: true });

  if (navigator.connection?.saveData) return;
  const idle = window.requestIdleCallback ?? setTimeout;
  const fetchAhead = () => idle(() => loadLeaflet().catch(() => {}));
  if (document.readyState === 'complete') fetchAhead();
  else window.addEventListener('load', fetchAhead, { once: true });
};

const init = async () => {
  renderPlaces = createPlacesView(({ lat, lng }) =>
    pick({ lat, lng }, { recenter: true })
  );
  renderDrawings = createDrawings();
  renderSundial = createSundial();
  $('locateBtn').addEventListener('click', locate);
  $('retryBtn').addEventListener('click', locate);
  $('coordsForm').addEventListener('submit', submitCoordinates);
  $('daySlider').addEventListener('input', pickDay);
  $('todayBtn').addEventListener('click', backToToday);

  setLocation(state.location);
  // The title shows sun time, so that is the minute a background tab waits for.
  createTicker(tick, {
    titleOffsetMs: () => sumTerms(exactTime()).total * 1000
  }).start();
  window.addEventListener('resize', tick);
  // Labels change width once Jost has arrived.
  document.fonts?.ready.then(tick);
  darkScheme.addEventListener('change', tick);
  setStatus('idle');
  showMapOnScroll();
  // Asking where the visitor is takes a click. Returning visitors who already
  // said yes are located straight away.
  const granted = await hasLocationPermission();
  if (granted && state.source === 'idle') locate();
};

init();
