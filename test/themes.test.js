import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';
import { CARDS, STATS } from '../public/cards.js';
import { THEMES, resolveTheme } from '../public/themes.js';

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

test('eski hamamcan ve altin temaları kaldırıldı, her temanın özgün Hamamcan versiyonu ve 38 simgesi var', () => {
  assert.equal('hamamcan' in THEMES, false);
  assert.equal('altin' in THEMES, false);
  assert.ok('hamamcan3d' in THEMES);
  const wanted = [...Object.keys(STATS).map((k) => `stat-${k}.svg`), ...Object.keys(CARDS).map((k) => `card-${k}.svg`)].sort();
  const plus = resolveTheme('hamamcan3d', false);
  assert.equal(plus.isHamamcan, true);
  assert.equal(plus.kind, 'roach3d');
  assert.equal(plus.iconTheme, 'hamamcan3d');
  assert.ok(plus.art && Object.keys(plus.art).length > 0);

  for (const [id, base] of Object.entries(THEMES)) {
    if (id === 'hamamcan3d') continue;
    const classic = resolveTheme(id, false);
    assert.equal(classic.isHamamcan, false, `${id} klasik`);
    assert.equal(classic.kind, base.kind);
    assert.equal(classic.iconTheme, id);

    const adapted = resolveTheme(id, true);
    assert.equal(adapted.isHamamcan, true, `${id} hamamcan`);
    assert.equal(adapted.id, id);
    assert.equal(adapted.kind, 'roach');
    assert.equal(adapted.iconTheme, `hamamcan-${id}`);
    assert.deepEqual(readdirSync(new URL(`../public/icons/${adapted.iconTheme}`, import.meta.url)).sort(), wanted, adapted.iconTheme);
    assert.deepEqual(adapted.style, base.style);
    assert.deepEqual(adapted.solid, base.solid);
    assert.deepEqual(adapted.css, base.css);
    assert.equal(adapted.words?.stats?.castle, 'Kule');
    assert.equal(adapted.words?.stats?.fence, 'Bahçe Duvarı');
    assert.ok(adapted.anims?.dev === 'bus');
    assert.ok(adapted.sounds?.lose === 'ciglik');
  }
});

