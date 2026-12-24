import { expect, test } from '@playwright/test';

import { fillImpulse } from './reverb';
import { findSound, NORMAL, PRESETS, withSound, type Sound } from './songs';

const nightcore: Sound = { ...NORMAL, ...PRESETS.nightcore };

test('every song keeps its own sound, others are normal', () => {
  const echo: Sound = { ...NORMAL, reverb: 'strong' };
  const saved = withSound(withSound(null, 'a', nightcore), 'b', echo);
  expect(findSound(saved, 'a')).toEqual(nightcore);
  expect(findSound(saved, 'b')).toEqual(echo);
  expect(findSound(saved, 'c')).toEqual(NORMAL);
  expect(findSound(null, 'a')).toEqual(NORMAL);
});

test('a song that is normal again is forgotten', () => {
  const saved = withSound(null, 'a', nightcore);
  expect(withSound(saved, 'a', { ...NORMAL, pitchFollows: true })).toBe('[]');
});

test('keeps the newest 500 songs', () => {
  let saved: string | null = null;
  for (let i = 0; i < 500; i++) saved = withSound(saved, `${i}`, nightcore);
  saved = withSound(saved, '0', nightcore);
  saved = withSound(saved, 'new', nightcore);
  expect(JSON.parse(saved)).toHaveLength(500);
  expect(findSound(saved, '0')).toEqual(nightcore);
  expect(findSound(saved, '1')).toEqual(NORMAL);
});

test('ignores what it did not save itself', () => {
  for (const text of ['', '{', 'null', '{"a":1}', '[null,1,["a"]]']) {
    expect(findSound(text, 'a')).toEqual(NORMAL);
  }
  for (const bad of [{ speed: 0 }, { speed: '2' }, { reverb: 'huge' }]) {
    const text = JSON.stringify([
      ['a', { ...nightcore, ...bad }],
      ['b', nightcore],
    ]);
    expect(findSound(text, 'a')).toEqual(NORMAL);
    expect(findSound(text, 'b')).toEqual(nightcore);
  }
});

test('the echoes die away', () => {
  const samples = new Float32Array(48_000);
  fillImpulse(samples);
  const peak = (from: number, to: number) =>
    Math.max(...samples.slice(from, to).map(Math.abs));
  expect(peak(0, 1000)).toBeGreaterThan(0.2);
  expect(peak(47_000, 48_000)).toBeLessThan(0.002);
});
