import { ZONE_BOUNDARIES } from './constants.js';
import { getTimezone } from './exactaclock.js';

// Standard OSM tiles; map.css mutes them (and inverts them in dark mode) so
// the zone overlay stays the loudest thing on the map.
const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION =
  '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

// Web Mercator runs out just short of the poles.
const POLE = 85;

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const toLatLng = ({ lat, lng }) => [lat, lng];
const meridianPath = lng => [
  [-POLE, lng],
  [POLE, lng]
];

// Overlay colours live in CSS (see map.css), keyed off these class names, so
// they follow the theme without any JavaScript.
const meridian = (lng, className) =>
  L.polyline(meridianPath(lng), { className, interactive: false });

/**
 * @param {HTMLElement} element
 * @param {{center: {lat: number, lng: number}, onPick: Function}} options
 *   `onPick` receives coordinates whenever the user clicks the map or drops
 *   the pin somewhere new.
 * @returns {{setLocation: Function, setLive: Function}}
 *   Needs Leaflet (leaflet.js) to be there.
 */
export const createMap = (element, { center, onPick, places = [] }) => {
  const map = L.map(element, { worldCopyJump: true, zoomControl: false });
  map.setView(toLatLng(center), element.clientWidth < 600 ? 4 : 5);
  map.attributionControl.setPrefix(false);
  L.control.zoom({ position: 'bottomright' }).addTo(map);

  L.tileLayer(TILE_URL, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(map);

  ZONE_BOUNDARIES.forEach(lng => meridian(lng, 'zone-edge').addTo(map));

  // The zone the pin sits in, and its central meridian: the one line where
  // sun time and clock time agree.
  const band = L.rectangle(
    [
      [-POLE, 0],
      [POLE, 0]
    ],
    { className: 'zone-band', interactive: false }
  ).addTo(map);
  const centralMeridian = meridian(0, 'zone-meridian').addTo(map);

  // The listed places, as quiet dots. The list is the keyboard way to them.
  places.forEach(place => {
    const dot = L.circleMarker(toLatLng(place), {
      className: 'city-dot',
      radius: 4,
      bubblingMouseEvents: false
    })
      .bindTooltip(place.label, { direction: 'top', className: 'city-tip' })
      .on('click', () => onPick({ lat: place.lat, lng: place.lng }))
      .addTo(map);
    // Leaflet makes anything with a tooltip a tab stop: 33 of them is too many.
    dot.getElement()?.setAttribute('tabindex', '-1');
  });

  const marker = L.marker(toLatLng(center), {
    draggable: true,
    // Leaflet's marker takes focus but no keys. The list and the coordinates
    // form are the keyboard ways to choose a place.
    keyboard: false,
    title: 'Selected location — drag to move',
    icon: L.divIcon({
      className: 'sun-marker',
      html: '<span class="sun-marker__dot"></span>',
      iconSize: [28, 28],
      iconAnchor: [14, 14]
    })
  }).addTo(map);

  const pick = latlng => {
    const { lat, lng } = latlng.wrap();
    onPick({ lat, lng });
  };

  marker.on('dragend', () => pick(marker.getLatLng()));
  map.on('click', event => pick(event.latlng));

  // The map goes on past the date line, where every longitude comes back 360°
  // further on. The pin and its zone belong in the copy that is in view.
  let location = center;
  let drawn = null;
  const place = () => {
    const { lat, lng } = location;
    const shift = 360 * Math.round((map.getCenter().lng - lng) / 360);
    if (drawn?.location === location && drawn.shift === shift) return;
    drawn = { location, shift };

    marker.setLatLng([lat, lng + shift]);
    const zone = getTimezone(location);
    band.setBounds([
      [-POLE, zone.west + shift],
      [POLE, zone.east + shift]
    ]);
    centralMeridian.setLatLngs(meridianPath(zone.center + shift));
  };
  map.on('move', place);

  const setLocation = (coordinates, { recenter = false } = {}) => {
    location = coordinates;
    place();

    if (recenter) {
      map.setView(toLatLng(coordinates), map.getZoom(), {
        animate: !reducedMotion.matches
      });
    }
  };

  // The panel takes its height from the list beside it, which arrives later.
  if (window.ResizeObserver) {
    new ResizeObserver(() => map.invalidateSize()).observe(element);
  }

  const setLive = live =>
    marker.getElement()?.classList.toggle('is-live', live);

  return { setLocation, setLive };
};
