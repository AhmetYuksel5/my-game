import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';
import { CARDS, STATS } from '../public/cards.js';
import { THEMES } from '../public/themes.js';

test('her temanın bütün simgeleri var', () => {
  const wanted = [...Object.keys(STATS).map((k) => `stat-${k}.svg`), ...Object.keys(CARDS).map((k) => `card-${k}.svg`)].sort();
  for (const id of Object.keys(THEMES)) {
    assert.deepEqual(readdirSync(new URL(`../public/icons/${id}`, import.meta.url)).sort(), wanted, id);
  }
});
