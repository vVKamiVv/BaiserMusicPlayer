import { test, expect } from '@playwright/test';

import { areJapanese, hasNativeTitle, sameLyrics } from './lyrics-language';

test('timestamps left in plain lyrics do not make them different', () => {
  const line = '無敵の笑顔で荒らすメディア';

  expect(sameLyrics(line, `[00:12.87] ${line}`)).toBe(true);
  expect(sameLyrics(line, 'With that unbeatable smile')).toBe(false);
});

test('finds a title in its own script, also as the second title', () => {
  expect(hasNativeTitle('Idol', 'YOASOBI「アイドル」 Official Music Video')).toBe(
    true,
  );
  expect(hasNativeTitle('봄날')).toBe(true);
  expect(
    hasNativeTitle('Idol', 'YOASOBI / Idol (「アイドル」English Ver. )'),
  ).toBe(false);
  expect(hasNativeTitle('Yellow', undefined)).toBe(false);
  expect(hasNativeTitle('1999', '')).toBe(false);
});

test('lines without kana belong to the language of the song', () => {
  expect(areJapanese(['森羅万象', '人の在る所に'])).toBe(true);
  expect(areJapanese(['森羅万象'])).toBe(false);
});
