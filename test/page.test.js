import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// From the root, where vitest runs
const read = path => readFileSync(path, 'utf8');

const modulesOf = (path, seen = new Set()) => {
  if (seen.has(path)) return seen;
  seen.add(path);
  const imports = read(path).matchAll(/from '\.\/([\w-]+\.js)'/g);
  for (const [, name] of imports) modulesOf(`src/${name}`, seen);
  return seen;
};

describe('index.html', () => {
  it('announces every module the app is made of, and no others', () => {
    const page = new DOMParser().parseFromString(
      read('index.html'),
      'text/html'
    );
    const links = [...page.querySelectorAll('link[rel="modulepreload"]')];
    expect(links.map(link => link.getAttribute('href')).sort()).toEqual(
      [...modulesOf('src/app.js')].sort()
    );
  });
});
