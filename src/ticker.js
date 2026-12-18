// Re-renders the clock from the real time on every tick, never by counting
// ticks, so a throttled or frozen background timer cannot leave the display
// (or the tab title) stale. Also renders immediately when the tab becomes
// visible again.
export const createTicker = (
  render,
  {
    intervalMs = 250,
    doc = document,
    setTimer = setInterval,
    clearTimer = clearInterval
  } = {}
) => {
  let timer = null;
  const onVisibility = () => {
    if (doc.visibilityState !== 'hidden') render();
  };

  return {
    start: () => {
      if (timer !== null) return;
      render();
      timer = setTimer(render, intervalMs);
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
