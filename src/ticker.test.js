import { describe, expect, test, vi } from 'vitest';

import { createTicker } from './ticker.js';

describe('createTicker', () => {
  test('renders immediately and on every interval tick', () => {
    vi.useFakeTimers();
    const render = vi.fn();
    const ticker = createTicker(render, { intervalMs: 250 });
    ticker.start();
    expect(render).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1000);
    expect(render).toHaveBeenCalledTimes(5);
    ticker.stop();
    vi.advanceTimersByTime(1000);
    expect(render).toHaveBeenCalledTimes(5);
    vi.useRealTimers();
  });

  test('re-renders when the tab becomes visible again, without waiting for a tick', () => {
    vi.useFakeTimers();
    const render = vi.fn();
    const ticker = createTicker(render);
    ticker.start();
    render.mockClear();
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'visible'
    });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(render).toHaveBeenCalledTimes(1);
    ticker.stop();
    vi.useRealTimers();
  });

  test('display follows the real clock after a long throttled gap', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2024-06-01T12:00:00Z'));
    const seen = [];
    const ticker = createTicker(() => seen.push(Date.now()));
    ticker.start();
    // Simulate the browser freezing timers for 5 min: only the clock moves.
    vi.setSystemTime(new Date('2024-06-01T12:05:00Z'));
    document.dispatchEvent(new Event('visibilitychange'));
    expect(seen.at(-1)).toBe(Date.parse('2024-06-01T12:05:00Z'));
    ticker.stop();
    vi.useRealTimers();
  });
});
