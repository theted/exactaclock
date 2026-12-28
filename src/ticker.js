// Re-renders the clock from the real time on every tick, never by counting
// ticks, so a throttled or frozen background timer cannot leave the display
// (or the tab title) stale. Also renders immediately when the tab becomes
// visible again.
//
// The clocks change on the whole second, so that is when the page wakes up,
// and it does nothing in between. In a background tab only the title is to be
// seen, and it shows minutes.

const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
// Timers may fire a moment early; aim just past the turn, never just before.
const MARGIN_MS = 5;

// Time left until `clock` (milliseconds) reaches its next whole `step`.
export const untilNext = (clock, step) =>
  step - (((clock % step) + step) % step) + MARGIN_MS;

/**
 * @param {Function} render
 * @param {{titleOffsetMs?: Function}} [options] `titleOffsetMs` returns how far
 *   the clock in the title is ahead of UTC, so a hidden tab wakes up on its
 *   minute.
 */
export const createTicker = (
  render,
  {
    titleOffsetMs = () => 0,
    doc = document,
    now = Date.now,
    setTimer = setTimeout,
    clearTimer = clearTimeout
  } = {}
) => {
  let timer = null;
  const isHidden = () => doc.visibilityState === 'hidden';

  const schedule = () => {
    clearTimer(timer);
    const wait = isHidden()
      ? untilNext(now() + titleOffsetMs(), MINUTE_MS)
      : untilNext(now(), SECOND_MS);
    timer = setTimer(tick, wait);
  };
  const tick = () => {
    render();
    schedule();
  };
  const onVisibility = () => {
    if (isHidden()) schedule();
    else tick();
  };

  return {
    start: () => {
      if (timer !== null) return;
      tick();
      doc.addEventListener('visibilitychange', onVisibility);
    },
    stop: () => {
      if (timer === null) return;
      clearTimer(timer);
      timer = null;
      doc.removeEventListener('visibilitychange', onVisibility);
    }
  };
};
