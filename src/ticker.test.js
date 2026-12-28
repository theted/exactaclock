import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { createTicker, untilNext } from './ticker.js';

const setVisibility = state => {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => state
  });
  document.dispatchEvent(new Event('visibilitychange'));
};

describe('createTicker', () => {
  let ticker;
  const start = (render, options) => {
    ticker = createTicker(render, options);
    ticker.start();
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2024-06-01T12:00:00.400Z'));
  });

  afterEach(() => {
    ticker?.stop();
    setVisibility('visible');
    vi.useRealTimers();
  });

  test('renders at once, then once on every whole second', () => {
    const seen = [];
    start(() => seen.push(Date.now()));
    vi.advanceTimersByTime(3000);
    expect(seen).toHaveLength(4);
    // Within a few milliseconds after the second, never before it.
    for (const time of seen.slice(1)) expect(time % 1000).toBeLessThan(20);
    ticker.stop();
    vi.advanceTimersByTime(3000);
    expect(seen).toHaveLength(4);
  });

  test('sleeps in a hidden tab until the minute in the title turns', () => {
    const seen = [];
    // Sun time runs 20 s ahead, so its minute turns 20 s before the UTC one.
    start(() => seen.push(Date.now()), { titleOffsetMs: () => 20000 });
    seen.length = 0;
    setVisibility('hidden');
    vi.advanceTimersByTime(2 * 60 * 1000);
    expect(
      seen.map(time => new Date(time).toISOString().slice(14, 19))
    ).toEqual(['00:40', '01:40']);
  });

  test('renders immediately when the tab becomes visible again', () => {
    const render = vi.fn();
    start(render);
    setVisibility('hidden');
    render.mockClear();
    setVisibility('visible');
    expect(render).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1000);
    expect(render).toHaveBeenCalledTimes(2);
  });

  test('display follows the real clock after a long throttled gap', () => {
    const seen = [];
    start(() => seen.push(Date.now()));
    // Simulate the browser freezing timers for 5 min: only the clock moves.
    vi.setSystemTime(new Date('2024-06-01T12:05:00Z'));
    setVisibility('visible');
    expect(seen.at(-1)).toBe(Date.parse('2024-06-01T12:05:00Z'));
  });
});

test('untilNext lands just past the turn, before 1970 as well', () => {
  expect(untilNext(1400, 1000)).toBe(605);
  expect(untilNext(2000, 1000)).toBe(1005);
  expect(untilNext(-400, 1000)).toBe(405);
});
