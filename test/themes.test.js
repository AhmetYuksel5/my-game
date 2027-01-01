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

test('temaya özel CGI sanat dosyaları mevcut', () => {
  const validKeys = new Set([...Object.keys(STATS).map((k) => `stat-${k}`), ...Object.keys(CARDS).map((k) => `card-${k}`)]);
  for (const [id, { art }] of Object.entries(THEMES)) {
    if (!art) continue;
    const files = new Set(readdirSync(new URL(`../public/art/${id}`, import.meta.url)));
    for (const [key, name] of Object.entries(art)) {
      assert.ok(validKeys.has(key), `${id}: geçersiz art anahtarı ${key}`);
      assert.ok(files.has(`${name}.webp`), `${id}: eksik dosya art/${id}/${name}.webp`);
    }
  }
});

test('eski hamamcan ve altin temaları kaldırıldı, Hamamcan+ tek başına bir tema', () => {
  assert.equal('hamamcan' in THEMES, false);
  assert.equal('altin' in THEMES, false);
  assert.ok('hamamcan3d' in THEMES);
  const plus = THEMES.hamamcan3d;
  assert.equal(plus.kind, 'roach3d');
  assert.ok(plus.art && Object.keys(plus.art).length > 0);
  assert.equal(plus.words?.stats?.castle, 'Kule');
  assert.equal(plus.words?.stats?.fence, 'Bahçe Duvarı');
  assert.equal(plus.words?.cards?.mancinik, 'Böcek Mancınığı');
  for (const key of Object.keys(CARDS)) assert.ok(`card-${key}` in plus.art, `hamamcan3d eksik kart sanatı: ${key}`);
  assert.equal(plus.anims?.dev, 'bus');
  for (const [id, theme] of Object.entries(THEMES)) assert.equal(theme.id, id);
  const iconDirs = readdirSync(new URL('../public/icons', import.meta.url));
  assert.equal(iconDirs.some((d) => d.startsWith('hamamcan-')), false);
});

