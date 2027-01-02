import { beforeEach, expect, test, vi } from 'vitest';

// As much of Leaflet as map.js uses. It remembers where things were put.
const fakeLeaflet = () => {
  const handlers = {};
  const made = {};
  let center = { lat: 0, lng: 0 };
  const layer = more => {
    const it = {
      addTo: () => it,
      on: () => it,
      bindTooltip: () => it,
      getElement: () => null,
      ...more
    };
    return it;
  };
  const map = {
    attributionControl: { setPrefix: () => {} },
    on: (names, handler) => {
      for (const name of names.split(' ')) handlers[name] = handler;
      return map;
    },
    setView: ([lat, lng]) => {
      center = { lat, lng };
      handlers.move?.();
    },
    getCenter: () => center,
    getZoom: () => 3,
    invalidateSize: () => {}
  };
  const L = {
    map: () => map,
    control: { zoom: () => layer() },
    tileLayer: () => layer(),
    divIcon: () => ({}),
    circleMarker: () => layer(),
    polyline: path =>
      layer({
        path,
        setLatLngs(next) {
          this.path = next;
          made.meridian = next[0][1];
        }
      }),
    rectangle: () =>
      layer({
        setBounds: ([[, west], [, east]]) => (made.band = [west, east])
      }),
    marker: () =>
      layer({ setLatLng: ([, lng]) => (made.pin = lng), getLatLng: () => {} })
  };
  const click = lng => {
    const wrapped = ((((lng + 180) % 360) + 360) % 360) - 180;
    handlers.click({ latlng: { wrap: () => ({ lat: -20, lng: wrapped }) } });
  };
  return { L, made, map, click };
};

let fake;
let map;
const picked = vi.fn();
beforeEach(async () => {
  vi.resetModules();
  picked.mockReset();
  window.matchMedia = () => ({ matches: true });
  fake = fakeLeaflet();
  vi.stubGlobal('L', fake.L);
  const { createMap } = await import('./map.js');
  map = createMap(document.createElement('div'), {
    center: { lat: -33.87, lng: 151.21 },
    // As app.js does it: what is picked becomes the location.
    onPick: coordinates => {
      picked(coordinates);
      map.setLocation(coordinates);
    }
  });
});

test('puts the pin where the map was clicked, past the date line too', () => {
  fake.click(200);
  expect(picked).toHaveBeenCalledWith({ lat: -20, lng: -160 });
  expect(fake.made).toEqual({ pin: 200, band: [187.5, 202.5], meridian: 195 });
});

test('keeps the pin in sight when Leaflet moves back to its own world', () => {
  fake.click(200);
  // What it does while somebody drags the map past the date line
  fake.map.setView([-20, -170]);
  expect(fake.made).toEqual({
    pin: -160,
    band: [-172.5, -157.5],
    meridian: -165
  });
});

test('goes to a chosen place in the world that has the cities on it', () => {
  map.setLocation({ lat: -13.83, lng: -171.77 }, { recenter: true });
  expect(fake.map.getCenter().lng).toBe(-171.77);
  expect(fake.made.pin).toBe(-171.77);
});
