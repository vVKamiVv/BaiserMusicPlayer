import { test, expect } from '@playwright/test';

import { parseLyricsFile } from './parsers/lyricsfile';
import { retimeLines, SAME_TIMING } from './timing';
import { addWordTimes, fitWords } from './word-times';

const FILE = `\
version: "1.0"
metadata:
  title: 'lines: of a song'
  offset_ms: 0
lines:
  - text: Say "it's" me
    words:
      - text: "Say "
        start_ms: 1200
        end_ms: 1500
      - text: "\\"it's\\" "
        start_ms: 1500
      - text: me
        start_ms: 1900
    start_ms: 1200
    end_ms: 2800
  - text: 'super-nova: it''s'
    start_ms: 3000
    words:
      - text: super-
        start_ms: 3000
      - text: 'nova: '
        start_ms: 3400
      - text: it's
        start_ms: 3900
  - text: Mhmh
    words: []
    start_ms: 5000
plain: |-
  Say "it's" me
`;

const line = (text: string, timeInMs: number) => ({
  time: '',
  timeInMs,
  duration: 1000,
  text,
});

test('reads the words of a lyricsfile', () => {
  const lines = parseLyricsFile(FILE);
  expect(lines.map(({ text, timeInMs }) => [text, timeInMs])).toEqual([
    ['Say "it\'s" me', 1200],
    ["super-nova: it's", 3000],
    ['Mhmh', 5000],
  ]);
  expect(lines[0].words).toEqual([
    { text: 'Say ', timeInMs: 1200 },
    { text: '"it\'s" ', timeInMs: 1500 },
    { text: 'me', timeInMs: 1900 },
  ]);
  expect(lines[2].words).toEqual([]);

  // Lists don't have to be indented, and lines can end with \r\n
  const flat = FILE.replace(
    /^ {2}(?= *(- )?(text|words|start_ms|end_ms))/gm,
    '',
  );
  expect(flat).toContain('\n- text: Mhmh');
  expect(parseLyricsFile(flat.replaceAll('\n', '\r\n'))).toEqual(lines);
});

test('adds the words to the same line, wherever that is', () => {
  const file = `\
lines:
- text: la la
  start_ms: 1000
  words:
  - text: "la "
    start_ms: 1000
  - text: la
    start_ms: 1300
- text: la la
  start_ms: 9000
  words:
  - text: "la "
    start_ms: 9000
  - text: la
    start_ms: 9700
`;
  const lines = [line('la la', 9200), line('other', 12_000), line('', 13_000)];
  expect(addWordTimes(lines, file)).toEqual([
    {
      ...lines[0],
      words: [
        { word: 'la ', timeInMs: 9200 },
        { word: 'la', timeInMs: 9900 },
      ],
    },
    lines[1],
    lines[2],
  ]);
});

test('leaves the lines alone when the file is missing or unclear', () => {
  const lines = [line('la la', 1000)];
  const folded = 'lines:\n- text: "la\n    la"\n  start_ms: 1000\n';
  const original = console.warn;
  console.warn = () => {};
  try {
    for (const file of [undefined, null, '', 'lines: []', '{}', folded]) {
      expect(addWordTimes(lines, file)).toEqual(lines);
    }
  } finally {
    console.warn = original;
  }
});

test('cuts a line at its words only if they are all there', () => {
  const words = (...texts: string[]) =>
    texts.map((word, timeInMs) => ({ word, timeInMs }));
  const cut = (text: string, ...texts: string[]) =>
    fitWords(text, words(...texts)).map(({ word }) => word);

  expect(cut('When the truth', 'When', 'the', 'truth')).toEqual([
    'When ',
    'the ',
    'truth',
  ]);
  expect(cut('夢を 見る', '夢', 'を', ' ', '見る')).toEqual([
    '夢',
    'を ',
    '見る',
  ]);
  expect(cut('When the truth', 'When', 'truth')).toEqual([]);
  expect(fitWords('a', [{ word: 'a', timeInMs: NaN }])).toEqual([]);

  const mixedUp = [1000, 3000, 2000].map((timeInMs, i) => ({
    word: 'abc'[i],
    timeInMs,
  }));
  expect(fitWords('a b c', mixedUp).map(({ timeInMs }) => timeInMs)).toEqual([
    1000, 3000, 3000,
  ]);
});

test('nightcore changes the times of the words too', () => {
  const words = [
    { word: 'a ', timeInMs: 10_000 },
    { word: 'b', timeInMs: 12_000 },
  ];
  const [moved] = retimeLines(
    [{ ...line('a b', 10_000), words }],
    SAME_TIMING,
    { rate: 0.8, start: 1000 },
  );
  expect(moved.words).toEqual([
    { word: 'a ', timeInMs: 9000 },
    { word: 'b', timeInMs: 10_600 },
  ]);
});
