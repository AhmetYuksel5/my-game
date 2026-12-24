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

test('temaya özel adlar ve laflar gerçek kartlara ait', () => {
  for (const [id, { words = {}, anims = {} }] of Object.entries(THEMES)) {
    const icons = new Set(readdirSync(new URL(`../public/icons/${id}`, import.meta.url)));
    for (const key of [...Object.keys(words.cards ?? {}), ...Object.keys(anims)]) assert.ok(key in CARDS, `${id}: ${key}`);
    for (const key of Object.keys(words.stats ?? {})) assert.ok(key in STATS, `${id}: ${key}`);
    for (const [key, { say, reply, avatar, replyAvatar }] of Object.entries(words.quips ?? {})) {
      assert.ok(key === 'at' || key in CARDS, `${id}: ${key}`);
      for (const line of [...say, ...(reply ?? [])]) assert.ok(line === null || line.length <= 48, line); // balona sığsın
      for (const a of [avatar, replyAvatar].filter(Boolean)) assert.ok(icons.has(`${a}.svg`), `${id}: ${key} -> ${a}`);
    }
  }
});
