import { test, expect } from '@playwright/test';
import Kuroshiro from 'kuroshiro';

import { KANA_END, KANA_START, parseFurigana } from './furigana';

import type KuromojiAnalyzer from 'kuroshiro-analyzer-kuromoji';

/** What Kuroshiro makes of these words, without loading its dictionary */
const furigana = async (tokens: [text: string, reading: string][]) => {
  const kuroshiro = new Kuroshiro();
  await kuroshiro.init({
    init: () => Promise.resolve(),
    parse: () =>
      Promise.resolve(
        tokens.map(([text, reading]) => ({ surface_form: text, reading })),
      ),
  } as KuromojiAnalyzer);

  const line = tokens.map(([text]) => text).join('');
  const html = await kuroshiro.convert(line, {
    to: 'hiragana',
    mode: 'furigana',
    delimiter_start: KANA_START,
    delimiter_end: KANA_END,
  });
  return parseFurigana(html, line);
};

test('puts the kana above the kanji only', async () => {
  expect(
    await furigana([
      ['夢', 'ユメ'],
      ['を', 'ヲ'],
      ['食べる', 'タベル'],
    ]),
  ).toEqual([
    { text: '夢', kana: 'ゆめ' },
    { text: 'を' },
    { text: '食', kana: 'た' },
    { text: 'べる' },
  ]);
});

test('keeps brackets and tags in a line as text', async () => {
  expect(
    await furigana([
      ['<b>', '<b>'],
      ['君', 'キミ'],
      ['(', '('],
      ['髙', '髙'],
      [')', ')'],
    ]),
  ).toEqual([
    { text: '<b>' },
    { text: '君', kana: 'きみ' },
    { text: '(' },
    { text: '髙' },
    { text: ')' },
  ]);
});

test('leaves a line alone that has no kana to show or came back different', () => {
  expect(parseFurigana('かな', 'かな')).toBeNull();
  expect(
    parseFurigana(
      '<ruby>夢<rp>\uE000</rp><rt>ゆめ</rt><rp>\uE001</rp></ruby>',
      '夢 ',
    ),
  ).toBeNull();
});
