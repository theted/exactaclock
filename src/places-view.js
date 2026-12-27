// "Noon crosses the zone": the ruler and the list of places. The maths is in
// noons.js.

import { PLACE_GROUPS, PRESET_LOCATIONS } from './constants.js';
import { calculateDistance } from './exactaclock.js';
import { formatLongitude } from './format.js';
import {
  byNoon,
  describeNoon,
  formatNoon,
  spreadLabels,
  stackLabels,
  withNoons,
  zoneNoon,
  zoneRuler
} from './noons.js';
import { rovingFocus, setTabStop } from './roving.js';

const $ = id => document.getElementById(id);
const MS_PER_MINUTE = 60 * 1000;
// A pin this close to a listed place is that place.
const SAME_PLACE_KM = 12;
// Below this width the ruler stands on end.
const UPRIGHT_BELOW = 720;

const element = (tag, className, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

export const findPlace = (coordinates, places = PRESET_LOCATIONS) => {
  const near = places
    .map(place => ({
      place,
      km: calculateDistance(
        coordinates.lat,
        coordinates.lng,
        place.lat,
        place.lng
      )
    }))
    .sort((a, b) => a.km - b.km)[0];
  return near && near.km < SAME_PLACE_KM ? near.place : null;
};

const placeButton = (place, onSelect) => {
  const button = element('button', 'place-button');
  button.type = 'button';
  button.dataset.place = place.label;
  button.append(
    element('span', 'place-button__name', place.label),
    element('span', 'place-button__time')
  );
  button.addEventListener('click', () => onSelect(place));
  return button;
};

const setNoon = (button, place) => {
  const time = formatNoon(place.noon);
  button.lastElementChild.textContent = time;
  button.setAttribute('aria-label', `${place.label}, sun highest at ${time}`);
};

const mark = (button, isCurrent) => {
  if (isCurrent) button.setAttribute('aria-current', 'true');
  else button.removeAttribute('aria-current');
};

/* ── The ruler ──────────────────────────────────────────────────────── */

const line = (className, x1, y1, x2, y2) =>
  `<line class="${className}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
const text = (x, y, anchor, content, className = 'ruler__text') =>
  `<text class="${className}" x="${x}" y="${y}" text-anchor="${anchor}">${content}</text>`;

// Quarter hours on the zone clock that fall on the ruler.
const quarters = ({ start, end }) => {
  const step = 15 * MS_PER_MINUTE;
  const first = Math.ceil(start.getTime() / step) * step;
  const count = Math.max(0, Math.floor((end.getTime() - first) / step) + 1);
  return Array.from({ length: count }, (_, i) => new Date(first + i * step));
};

const flat = (ruler, buttons, width) => {
  const height = buttons[0]?.offsetHeight ?? 24;
  const x = at => 1 + at * (width - 2);
  const spots = stackLabels(
    ruler.places.map((place, i) => ({
      x: x(place.at),
      size: buttons[i].offsetWidth
    })),
    width
  );
  const rowCount = Math.max(1, ...spots.map(spot => spot.row + 1));
  const axis = rowCount * height + 22;
  const leaders = ruler.places.map((place, i) => {
    const top = axis - 10 - (spots[i].row + 1) * height;
    buttons[i].style.left = `${spots[i].left}px`;
    buttons[i].style.top = `${top}px`;
    return (
      line('ruler__leader', x(place.at), top + 3, x(place.at), axis) +
      `<circle class="ruler__dot" cx="${x(place.at)}" cy="${axis}" r="3.5"/>`
    );
  });
  const ticks = quarters(ruler).map(time => {
    const at = x(ruler.fraction(time));
    const noon = time.getUTCHours() === 12 && time.getUTCMinutes() === 0;
    return (
      line(
        noon ? 'ruler__noon' : 'ruler__tick',
        at,
        noon ? 0 : axis,
        at,
        axis + 7
      ) +
      text(
        at,
        axis + 24,
        'middle',
        noon ? 'Clock noon 12:00' : formatNoon(time)
      )
    );
  });
  const { zone } = ruler;
  return {
    height: axis + 70,
    point: at => ({ x: x(at), y: axis }),
    svg:
      line('ruler__axis', x(0), axis, x(1), axis) +
      ticks.join('') +
      leaders.join('') +
      text(
        x(0),
        axis + 66,
        'start',
        `${formatLongitude(zone.east)}, east edge`
      ) +
      text(x(1), axis + 66, 'end', `west edge, ${formatLongitude(zone.west)}`)
  };
};

const upright = (ruler, buttons) => {
  const height = buttons[0]?.offsetHeight ?? 32;
  const length = Math.max(280, buttons.length * height);
  const top = 30;
  const axis = 52;
  const y = at => top + at * length;
  const spread = spreadLabels(
    ruler.places.map(place => y(place.at) - top),
    height,
    length
  );
  const leaders = ruler.places.map((place, i) => {
    const label = top + spread[i];
    buttons[i].style.left = `${axis + 34}px`;
    buttons[i].style.top = `${label - height / 2}px`;
    return (
      `<path class="ruler__leader" d="M${axis} ${y(place.at)}L${axis + 12} ${y(place.at)}L${axis + 26} ${label}L${axis + 34} ${label}"/>` +
      `<circle class="ruler__dot" cx="${axis}" cy="${y(place.at)}" r="3.5"/>`
    );
  });
  const ticks = quarters(ruler).map(time => {
    const at = y(ruler.fraction(time));
    const noon = time.getUTCHours() === 12 && time.getUTCMinutes() === 0;
    return (
      line(noon ? 'ruler__noon' : 'ruler__tick', axis - 7, at, axis, at) +
      text(axis - 12, at + 4, 'end', formatNoon(time))
    );
  });
  const { zone } = ruler;
  return {
    height: top + length + 34,
    point: at => ({ x: axis, y: y(at) }),
    svg:
      line('ruler__axis', axis, y(0), axis, y(1)) +
      ticks.join('') +
      leaders.join('') +
      text(axis - 7, 12, 'start', `${formatLongitude(zone.east)}, east edge`) +
      text(
        axis - 7,
        top + length + 26,
        'start',
        `${formatLongitude(zone.west)}, west edge`
      )
  };
};

/* ── Wiring ─────────────────────────────────────────────────────────── */

export const createPlacesView = onSelect => {
  const list = $('cityList');
  const ruler = $('ruler');
  const labels = element('div', 'ruler__labels');
  labels.setAttribute('role', 'group');
  labels.setAttribute(
    'aria-label',
    'Places in this zone, in the order the sun reaches them'
  );
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true');
  const sun = element('div', 'ruler__sun');
  sun.append(element('span', '', 'sun now'));
  ruler.append(svg, sun, labels);
  rovingFocus(labels);

  // The order of the sun is the same every day, so the list is built once.
  const today = Date.now();
  const groups = PLACE_GROUPS.map(({ label, places }) => {
    const section = element('div', 'city-group');
    const heading = element('h3', '', label);
    const items = element('ul', '');
    const buttons = byNoon(withNoons(today, places)).map(place =>
      placeButton(place, onSelect)
    );
    items.append(
      ...buttons.map(button => {
        const item = element('li', '');
        item.append(button);
        return item;
      })
    );
    section.append(heading, items);
    list.append(section);
    rovingFocus(items);
    setTabStop(items);
    return { items, buttons };
  });

  let layout = null;
  let drawn = '';
  let listed = '';

  const updateList = (day, chosen) => {
    const key = `${day}|${chosen?.label}`;
    if (key === listed) return;
    listed = key;
    const places = new Map(PRESET_LOCATIONS.map(p => [p.label, p]));
    groups.forEach(({ items, buttons }) => {
      buttons.forEach(button => {
        const place = places.get(button.dataset.place);
        setNoon(button, { ...place, noon: zoneNoon(day, place) });
        mark(button, place.label === chosen?.label);
      });
      if (!items.contains(document.activeElement)) {
        setTabStop(
          items,
          buttons.find(button => button.hasAttribute('aria-current'))
        );
      }
    });
  };

  const drawRuler = (day, coordinates, chosen) => {
    const width = ruler.clientWidth;
    if (!width) return;
    const pin = chosen ?? { ...coordinates, label: 'Your pin' };
    const places = chosen ? PRESET_LOCATIONS : [...PRESET_LOCATIONS, pin];
    const isUpright = width < UPRIGHT_BELOW;
    const fonts = document.fonts?.status;
    const key = [day, pin.lat, pin.lng, width, fonts].join('|');
    if (key === drawn) return;
    drawn = key;
    const zoned = zoneRuler(day, coordinates, places);
    const focused = labels.contains(document.activeElement)
      ? document.activeElement.dataset.place
      : null;
    ruler.classList.toggle('ruler--upright', isUpright);
    const buttons = zoned.places.map(place => {
      const button = placeButton(place, onSelect);
      setNoon(button, place);
      mark(button, place.label === pin.label);
      return button;
    });
    labels.replaceChildren(...buttons);
    layout = (isUpright ? upright : flat)(zoned, buttons, width);
    layout.fraction = zoned.fraction;
    ruler.style.height = `${layout.height}px`;
    svg.setAttribute('viewBox', `0 0 ${width} ${layout.height}`);
    svg.innerHTML = layout.svg;
    setTabStop(
      labels,
      buttons.find(button => button.hasAttribute('aria-current'))
    );
    buttons.find(button => button.dataset.place === focused)?.focus();

    const name = chosen?.label;
    const story = describeNoon(
      name,
      zoneNoon(day, coordinates),
      zoned.places.filter(place => place.label !== 'Your pin')
    );
    $('noonStory').textContent = story;
    $('zoneLede').textContent =
      `Every clock in ${zoned.zone.name} strikes twelve at once. The sun gets to the places in it one after another, from the east.`;
  };

  // `now` marks where on the ruler the sun stands at this very moment: it is
  // highest wherever solar noon is this time.
  return ({ day, coordinates, now }) => {
    const chosen = findPlace(coordinates);
    updateList(day, chosen);
    drawRuler(day, coordinates, chosen);
    if (!layout) return;
    const at = layout.fraction(now);
    sun.hidden = !(at >= 0 && at <= 1);
    if (!sun.hidden) {
      const { x, y } = layout.point(at);
      sun.style.translate = `${x}px ${y}px`;
    }
  };
};
