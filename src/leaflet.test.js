import { beforeEach, expect, test, vi } from 'vitest';

// Every test gets a module that hasn't fetched anything yet
let loadLeaflet;
beforeEach(async () => {
  vi.resetModules();
  document.head.innerHTML = '<link rel="stylesheet" href="map.css">';
  ({ loadLeaflet } = await import('./leaflet.js'));
});

const script = () => document.querySelector('script[src*="leaflet"]');
const styles = () => document.querySelectorAll('link[href*="leaflet"]');

test('asked twice, loads once', async () => {
  const both = [loadLeaflet(), loadLeaflet()];
  expect(document.querySelectorAll('script')).toHaveLength(1);
  styles()[0].onload();
  script().onload();
  await Promise.all(both);
});

test('a failure is not the last word: asked again, it tries again', async () => {
  const ahead = loadLeaflet();
  const failed = script();
  styles()[0].onload();
  failed.onerror();
  await expect(ahead).rejects.toThrow('did not load');

  const again = loadLeaflet();
  expect(script()).not.toBe(failed);
  script().onload();
  await again;
  // What did arrive isn't fetched a second time.
  expect(styles()).toHaveLength(1);
});
