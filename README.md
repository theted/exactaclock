# Exactaclock 🕐

Timezones round the sun off to the nearest hour. **Exactaclock doesn't.** It shows the
true solar time at your exact longitude, and how far that is from the zone clock.

Where you stand in your zone accounts for up to 30 minutes either way. The season adds
the equation of time: up to 14 minutes late in February and 16 early in November.

![Exactaclock in Stockholm on 28 December: the sky over the city with sun time 12:10 in large digits against 11:59 on UTC+1 clocks, the figure of eight of the analemma with today's sun 11 minutes right of the clock line, and today's low sun arc peaking at 11:49, with 6 h 9 min of daylight](docs/screenshot.webp)

## How it works

Mean solar time is a straight function of longitude:

| Quantity                    | Value                 |
| --------------------------- | --------------------- |
| One full rotation           | 360° in 24 h          |
| One hour of sun             | 15° of longitude      |
| One minute of sun           | 0.25° of longitude    |
| **One degree of longitude** | **4 minutes of time** |

So for a coordinate at longitude λ:

```
solar offset from UTC = λ × 4 minutes
nominal zone offset   = round(λ / 15) hours
correction            = solar offset − nominal zone offset      (always within ±30 min)
```

The correction is **0 on a zone's central meridian** and grows linearly to **±30 minutes
at the zone edges**, where it flips sign as you cross into the next zone. That is the
whole of the longitude part — it is continuous, symmetric, and has no special cases.

Latitude deliberately does not enter the time calculation: two points on the same
meridian see the sun cross it at the same moment, whether they are in Oslo or Cape Town.
Latitude _is_ used for the "nearest city" readout, via the Haversine formula.

> **Note:** these are _nautical_ timezones — clean 15° bands. Real political timezones
> have jagged borders, half-hour offsets and daylight saving. Exactaclock is a model of
> solar time, not a replacement for a tz database.

## Features ✨

- **☀️ Sun time, front and centre**: apparent (sundial) solar time at your exact longitude,
  beside what clocks in your zone say and a plain-language verdict on the gap
- **🌅 A sky that follows the sun**: the page's colour is set by the sun's real height at the
  chosen place, from bright day through twilight to stars
- **♾️ Analemma**: where the sun stands at clock noon on every day of the year; its distance
  from the middle line is how wrong the clock is
- **🕛 Today's arc**: sunrise, sunset and sun noon against clock noon, how long the day is and
  whether it is growing. In a polar night, the date the sun is back
- **📅 Another date**: slide through the year and watch the sun go round the figure of eight
- **🗺️ Another place**: 33 one-tap places, twelve in southern Sweden; or tap the map, drag
  the pin, or type coordinates
- **📏 Noon crosses the zone**: the places of a zone set out where the sun reaches them, so one
  clock turns out to have many noons
- **🖨️ A sundial for exactly here**: a dial calculated for your latitude and longitude, with
  the shadow it would throw now. Prints on one sheet of A4 with its gnomon to cut out and fold
- **➕ The sum**: zone clock, plus where you stand, plus the time of year, equals sun time
- **📍 Location when you ask**: "My location" follows you as you move, and compares the sun
  with your device's own clock when that runs on another offset
- **🌗 Light and dark**: the page below the horizon follows your system preference; with a
  dark preference the daytime sky stays deep blue
- **🔒 Private**: everything is computed in the browser, with no accounts and no cookies. Page
  loads are counted as daily totals, and no IP addresses are stored
- **🧪 Tested**: the sun's position is checked against worked examples from Meeus and NREL and
  US Naval Observatory rise and set times, and the sundial's hour lines against published angles

![Noon crosses the zone: a ruler of UTC+1 with the names of 22 cities leaning over the points where the sun reaches them on 28 December, from Kiruna at 11:40 to Hamburg at 12:21, with Malmö marked at 12:09; below it a map of southern Scandinavia and the list of places](docs/noon-crosses-the-zone.webp)

![A sundial for exactly here: a plate with the hours from 4 to 20 drawn for Malmö and the gnomon’s shadow at 08:54 on a June morning, beside a small picture of the A4 sheet and the button that prints it](docs/sundial.webp)

## The sundial 🖨️

The hour lines of a horizontal dial follow from the latitude φ and the sun's hour angle H:

```
tan(angle from the noon line) = sin φ × tan H
H = (clock − 12 h) × 15° + λ − zone meridian
```

The second line turns the dial for your longitude, so its numbers are those of your zone's
clock. After "My location" it is the clock of your device instead: Paris goes by UTC+1, though
the sun would put it in UTC+0. What is left is the equation of time, which changes through the year and so can't be in
the lines: the sheet has a curve with the minutes to add for each date. Print at any size, as
long as it isn't stretched.

Within about 28° of the equator the edge that throws the shadow is lifted off the plate,
because the hour lines would run together otherwise. There the first and last hour of the day
fall off the sides.

## Quick start 🚀

The app is plain ES modules with no build step, but it **must be served over HTTP**
(`file://` blocks module imports, and GPS needs a secure context).

```bash
npm ci
npm start          # http://127.0.0.1:3003, opens your browser
```

Or with Docker:

```bash
docker compose up  # http://localhost:3003
```

Both serve your working copy to this machine only, not to the network. `docker build .` on its
own makes an image with just the published files, served by an unprivileged nginx on port 8080.

GPS requires HTTPS on anything other than `localhost`. To try it on a phone, serve over HTTPS;
this one does listen on your network, so stop it when you are done:

```bash
brew install mkcert && mkcert -install && mkcert localhost
npx http-server . -p 3003 -S -C localhost.pem -K localhost-key.pem
```

The app asks where you are only when you press **My location**. Until then, or if you
decline, it shows the Royal Observatory in Greenwich, and you can pick any spot on the
map instead. If you have already allowed location for the site, it locates you on load.

## Development

```bash
npm run check          # lint + format check + tests, all at once

npm test               # tests in watch mode
npm run test:run       # tests once
npm run test:coverage  # tests with coverage

npm run lint           # eslint
npm run lint:fix       # eslint, fixing what it can
npm run format         # prettier
```

`test.html` (served alongside the app) is a visual reference page: it renders the same
functions across a set of cities and a sweep across UTC+0, so you can eyeball the
correction curve. The assertions live in `src/exactaclock.test.js`.

## Project structure 📁

```
exactaclock/
├── index.html            # The app
├── test.html             # Visual calculation reference
├── eslint.config.js      # Flat ESLint config
├── vitest.config.js
└── src/
    ├── app.js            # Controller: state and wiring
    ├── view.js           # DOM rendering and copy, above the horizon
    ├── map.js            # Leaflet map, zone overlay and pin
    ├── leaflet.js        # Fetches Leaflet, once the page has settled
    ├── geolocation.js    # watchPosition wrapper that always reaches a verdict
    ├── constants.js      # Timezone bands, cities, presets
    ├── exactaclock.js    # Core solar-time maths (no DOM)
    ├── sun.js            # Position of the sun, after NOAA's solar calculator
    ├── sky.js            # Sky colours from the sun's altitude
    ├── charts.js         # The analemma and the day's arc (SVG)
    ├── date.js           # Looking at another day
    ├── noons.js          # Sun noon per place, and the ruler's label layout
    ├── places-view.js    # The ruler and the list of places
    ├── sum.js            # The terms of the sum, and what each clock reads
    ├── daylight.js       # The length of the day and where it is heading
    ├── sundial.js        # Hour lines, gnomon and shadow of a sundial
    ├── sundial-draw.js   # The dial and the A4 sheet (SVG)
    ├── sundial-view.js   # The dial on screen, its words and the print button
    ├── ticker.js         # Wakes the page on the whole second
    ├── ground-view.js    # The sum and the "How it works" drawings
    ├── roving.js         # Arrow-key focus for the sets of places
    ├── format.js         # Display formatting
    ├── fonts/            # Jost (SIL Open Font License)
    ├── styles/
    │   ├── base.css      # Design tokens, base elements, page layout
    │   ├── components.css
    │   ├── sky.css       # The first screen
    │   ├── ground.css    # Below the horizon
    │   ├── sundial.css   # The dial, and the sheet of paper
    │   └── map.css       # Map panel, overlay, Leaflet restyling
    └── *.test.js         # One test file per module
```

`exactaclock.js`, `sun.js`, `sundial.js`, `daylight.js`, `sky.js`, `format.js` and
`geolocation.js` are DOM-free, and the views keep their pure helpers separate from their rendering, so the tests import exactly what the browser runs.

## API reference 🔧

```js
import { getExactTime } from './src/exactaclock.js';

const result = getExactTime({ lat: 59.3293, lng: 18.0686 }); // Stockholm
```

```js
{
  now:              Date,   // the true instant
  exactTime:        Date,   // mean solar time — read via UTC getters
  apparentTime:     Date,   // sundial time: mean plus the equation of time
  equationOfTimeMinutes: -1.0,
  standardTime:     Date,   // what a normal clock in this zone reads
  timezone:         { name: 'UTC+1', fullName: 'Central European Time',
                      offset: 1, center: 15, west: 7.5, east: 22.5 },
  solarOffsetMinutes:   72.27,   // λ × 4
  adjustmentMinutes:    12.27,   // how far solar time leads the zone clock
  adjustmentSeconds:   736.5,
  adjustmentRatio:       0.409,  // -1 … +1 across the zone
  closestTimezones: [ { timezone, distanceKm, distanceDegrees }, … ],
  nearestCity:      { name: 'Stockholm', country: 'Sweden', distanceKm: 0 },
  coordinates:      { lat: 59.3293, lng: 18.0686 }
}
```

> `exactTime` and `standardTime` are wall-clock instants pre-shifted into UTC. Format them
> with `timeZone: 'UTC'` (or the `formatClock` helper in `src/format.js`) so the viewer's
> own timezone doesn't get applied on top.

| Function                                    | Purpose                                          |
| ------------------------------------------- | ------------------------------------------------ |
| `getExactTime(coords, now?)`                | Everything above; `now` is injectable for tests  |
| `getTimezone(coords)`                       | The nominal 15° zone for a coordinate            |
| `getAdjustmentMinutes(coords)`              | Just the correction, in minutes                  |
| `getSolarOffsetMinutes(coords)`             | Solar offset from UTC, in minutes                |
| `getClosestTimezones(coords)`               | Current zone plus the neighbour it leans towards |
| `getNearestCity(coords)`                    | Closest city by great-circle distance            |
| `calculateDistance(lat1, lng1, lat2, lng2)` | Haversine distance in km                         |
| `normalizeLongitude(lng)`                   | Folds a longitude into [-180, 180]               |

The places offered are in `PLACE_GROUPS` (`src/constants.js`). Each must have a real standard
time equal to its 15° zone, which a test checks against its IANA zone.

## Browser support

Modern evergreen browsers — the app uses ES modules and `backdrop-filter`. Geolocation requires a secure context (HTTPS or `localhost`).

## Deployment (AWS CodeBuild) 🚢

Two CodeBuild projects, both in eu-west-1, triggered by GitHub webhooks:

- `exactaclock-deploy`: pushes to `master`. Runs lint, format check, tests and `npm run build`
  (`scripts/build.sh`, which copies only the publishable files into `dist/`), then syncs `dist/`
  to S3 and invalidates CloudFront. Buildspec: `buildspec/deploy.yml`.
- `exactaclock-test`: pull requests and other branches. Same checks, no deploy permissions.
  Fork pull requests wait for a `/codebuild_run(<sha>)` comment from a maintainer.
  Buildspec: `buildspec/test.yml`.

Bucket, distribution and the service roles are described in `codebuild-static.md` in the private
`theted/infrastructure` repo. Nothing secret lives in this repo.

Because the app is served as ES modules, `src/` must be deployed alongside `index.html`, and
`scripts/build.sh` lists what goes in rather than what stays out.

## License

MIT
