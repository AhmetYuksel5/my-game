import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { THEMES, themedCard } from '../public/themes.js';
import { CARDS } from '../public/cards.js';
import { ANIMATIONS, animationName, playEffect } from '../public/effects.js';
import { cuesFor, fileName, IMPACT, MUSIC, SOUNDS } from '../public/sound.js';

const dir = new URL('../public/sounds/', import.meta.url);
const files = [`${MUSIC}.mp3`, ...Object.keys(SOUNDS).flatMap((name) =>
  Array.from({ length: SOUNDS[name] }, (_, i) => fileName(name, i)))];

test('koddaki her ses dosyası var, fazlası yok, toplam 1,8 MB altında', () => {
  for (const file of files) assert.ok(existsSync(new URL(file, dir)), `${file} eksik`);
  const onDisk = readdirSync(dir).filter((f) => f.endsWith('.mp3'));
  assert.deepEqual(onDisk.sort(), [...files].sort());
  assert.ok(onDisk.reduce((sum, f) => sum + statSync(new URL(f, dir)).size, 0) < 1_800_000);
});

test("client.js'te çalınan sesler tanımlı", () => {
  const code = readFileSync(new URL('../public/client.js', import.meta.url), 'utf8');
  const calls = [...code.matchAll(/\bplay\((.+)\)/g)].flatMap(([, args]) => [...args.matchAll(/'([a-z-]+)'/g)].map((m) => m[1]));
  assert.ok(calls.length >= 6);
  for (const name of calls) assert.ok(name in SOUNDS, name);
});

test('her kartın ve animasyonun sesi var, darbe sesi animasyonla aynı anda', () => {
  globalThis.requestAnimationFrame = () => 0;
  globalThis.cancelAnimationFrame = () => {};
  const figure = new Proxy({}, { get: () => () => {} });
  const view = { theme: THEMES.sovalye, addLayer: () => ({ add: () => figure, remove() {} }), shake() {}, guard() {} };
  const stats = { castle: 30, fence: 10 };
  const seen = new Set();
  const themed = Object.values(THEMES).filter((theme) => theme.anims || theme.sounds)
    .flatMap((theme) => Object.keys(CARDS).map((key) => [key, themedCard(CARDS[key], key, theme), theme.sounds]));
  for (const [key, card, sounds] of [...Object.entries(CARDS), ...themed]) {
    const anim = animationName(card);
    seen.add(anim);
    const { impact, end } = playEffect(view, card, true, { me: stats, foe: stats });
    assert.equal(IMPACT[anim], impact, `${anim} darbe anı`);
    const cues = cuesFor(card, key, sounds);
    for (const [t, name] of cues) {
      assert.ok(name === 'hasar' || name in SOUNDS, `${key}: ${name}`);
      assert.ok(t >= 0 && t < end, `${key}: ${name} ${t}`);
    }
    assert.ok(cues.some(([t]) => t < 500), `${key} başlangıç sesi`);
    assert.ok(cues.some(([t]) => Math.abs(t - impact) <= 50), `${key} darbe sesi`);
    if (card.effects.some((e) => e.attack)) assert.ok(cues.some(([t, name]) => name === 'hasar' && t === impact), `${key} hasar sesi`);
  }
  assert.deepEqual([...seen].sort(), Object.keys(ANIMATIONS).sort());
});
