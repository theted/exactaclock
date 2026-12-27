import { describe, expect, test } from 'vitest';

import { nextIndex, rovingFocus, setTabStop } from './roving.js';

describe('roving focus', () => {
  test('wraps round with the arrows and jumps with Home and End', () => {
    expect(nextIndex('ArrowDown', 2, 3)).toBe(0);
    expect(nextIndex('ArrowLeft', 0, 3)).toBe(2);
    expect(nextIndex('End', 0, 3)).toBe(2);
    expect(nextIndex('Tab', 0, 3)).toBeNull();
  });

  test('keeps a single tab stop that follows the focus', () => {
    document.body.innerHTML =
      '<div><button>a</button><button>b</button><button>c</button></div>';
    const list = document.body.firstElementChild;
    const [a, b] = list.children;
    rovingFocus(list);
    setTabStop(list);
    expect([...list.children].map(el => el.tabIndex)).toEqual([0, -1, -1]);

    a.focus();
    a.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })
    );
    expect(document.activeElement).toBe(b);
    expect([...list.children].map(el => el.tabIndex)).toEqual([-1, 0, -1]);
  });
});
