// Leaflet, from its CDN. The map is below the first screen, so the page fetches
// the library once it has nothing better to do, and not before it shows the time.
const BASE = 'https://unpkg.com/leaflet@1.9.4/dist/';

const add = (tag, attributes, place) =>
  new Promise((resolve, reject) => {
    const element = Object.assign(document.createElement(tag), {
      ...attributes,
      crossOrigin: '',
      onload: resolve,
      onerror: () => {
        element.remove();
        reject(new Error(`${tag} from ${BASE} did not load`));
      }
    });
    place(element);
  });

// Loads once, unless that fails: then whoever asks next tries again. The first
// try comes long before anybody needs the map, maybe while the network is away.
const once = load => {
  let loading = null;
  return () =>
    (loading ??= load().catch(error => {
      loading = null;
      throw error;
    }));
};

const loadStyles = once(() =>
  add(
    'link',
    {
      rel: 'stylesheet',
      href: `${BASE}leaflet.css`,
      integrity: 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY='
    },
    // Ahead of the page's own styles, which restyle it (map.css)
    link => document.querySelector('link[rel="stylesheet"]').before(link)
  )
);
const loadScript = once(() =>
  add(
    'script',
    {
      src: `${BASE}leaflet.js`,
      integrity: 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo='
    },
    script => document.head.append(script)
  )
);

/** Resolves when `window.L` and its styles are there. */
export const loadLeaflet = () => Promise.all([loadStyles(), loadScript()]);
