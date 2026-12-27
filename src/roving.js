// One tab stop for a set of buttons; arrows, Home and End move inside it.

export const nextIndex = (key, index, length) =>
  ({
    ArrowRight: (index + 1) % length,
    ArrowDown: (index + 1) % length,
    ArrowLeft: (index - 1 + length) % length,
    ArrowUp: (index - 1 + length) % length,
    Home: 0,
    End: length - 1
  })[key] ?? null;

// Makes `chosen` (or else the first button) the one that Tab reaches.
export const setTabStop = (container, chosen) => {
  const buttons = [...container.querySelectorAll('button')];
  const stop = buttons.includes(chosen) ? chosen : buttons[0];
  buttons.forEach(button => {
    button.tabIndex = button === stop ? 0 : -1;
  });
};

export const rovingFocus = container => {
  container.addEventListener('keydown', event => {
    const buttons = [...container.querySelectorAll('button')];
    const index = buttons.indexOf(event.target);
    const next = index < 0 ? null : nextIndex(event.key, index, buttons.length);
    if (next === null) return;
    event.preventDefault();
    buttons[next].focus();
  });
  container.addEventListener('focusin', event => {
    if (event.target.matches('button')) setTabStop(container, event.target);
  });
};
