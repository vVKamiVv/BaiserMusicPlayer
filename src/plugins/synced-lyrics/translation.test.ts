import { test, expect } from '@playwright/test';

import {
  linesToTranslate,
  parseAnswer,
  toBatches,
  toServiceCode,
} from './translation';

test('sends each line once, in as few requests as possible', () => {
  const lines = linesToTranslate(['[Chorus]', 'a  b ', '', 'c', 'a b', ' ']);
  expect(lines).toEqual(['a b', 'c']);

  expect(toBatches(lines)).toEqual([['a b', 'c']]);
  expect(toBatches(['aaa', 'bbb', 'c', 'too long'], 6)).toEqual([
    ['aaa'],
    ['bbb', 'c'],
    ['too long'],
  ]);
  expect(toBatches([])).toEqual([]);
});

test('finds the line of each translation', () => {
  const lines = ['夢を見る', 'oh yeah', '君と'];
  // A sentence can span lines, and a line can have several sentences
  const answer = [
    [
      ['Ich träume\nOh ', '夢を見る\noh ', null, null, 3],
      ['yeah\n', 'yeah\n'],
      ['mit dir', '君と'],
      [null, null, null, 'Yume o miru'],
    ],
    null,
    'ja',
    null,
  ];
  expect(parseAnswer(answer, lines, 'de')).toEqual([
    ['夢を見る', 'Ich träume'],
    ['君と', 'mit dir'],
  ]);
});

test('adds nothing to lyrics that already are in that language', () => {
  const answer = [[['olá\ntu', 'olá\ntu']], null, 'pt'];
  expect(parseAnswer(answer, ['olá', 'tu'], toServiceCode('pt'))).toEqual([]);
});

test('refuses answers it cannot match to the lines', () => {
  expect(() =>
    parseAnswer([[['a b']], null, 'ja'], ['1', '2'], 'en'),
  ).toThrow();
  expect(() => parseAnswer([null, null, 'ja'], ['1'], 'en')).toThrow();
  expect(() => parseAnswer('<html>', ['1'], 'en')).toThrow();
});
