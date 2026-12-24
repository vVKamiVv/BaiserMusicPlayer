import { test, expect } from '@playwright/test';

import {
  type GeniusSong,
  matchTranslation,
  pickSong,
  pickTranslation,
} from './genius-match';

const songs = (...list: [title: string, artist: string][]): GeniusSong[] =>
  list.map(([title, artist], id) => ({
    id,
    path: `/song-${id}`,
    title,
    artists: [artist],
  }));

test('finds the song in its own script and in latin letters', () => {
  const found = songs(
    [
      'Mina - 青い箱 (Aoi Hako) (English Translation)',
      'Genius English Translations',
    ],
    ['青い箱 (Aoi Hako) (English Version)', '美奈 (Mina)'],
    ['青い箱 (Aoi Hako)', 'Somebody Else'],
    ['青い空 (Aoi Sora)', '美奈 (Mina)'],
    ['青い箱 (Aoi Hako)', '美奈 (Mina)'],
  );

  expect(pickSong(found, ['Aoi Hako'], ['Mina'])?.id).toBe(4);
  expect(pickSong(found, ['青い箱'], ['美奈'])?.id).toBe(4);
  expect(
    pickSong(found, ['Mina - 青い箱 (feat. Taro)'], ['Taro & Mina'])?.id,
  ).toBe(4);
  // That version is the one that plays
  expect(pickSong(found, ['Aoi Hako (English Ver.)'], ['Mina'])?.id).toBe(1);
});

test('rather finds no song than the wrong one', () => {
  const none = (title: string, artist: string, ...found: GeniusSong[]) =>
    expect(pickSong(found, [title], [artist])).toBeUndefined();

  none('Box', 'Mina', ...songs(['Box (Remix)', 'Mina'], ['Boxes', 'Mina']));
  none('Box (Live)', 'Mina', ...songs(['Chair (Live)', 'Mina']));
  none('Box (feat. Taro)', 'Mina', ...songs(['Chair (feat. Taro)', 'Mina']));
  none('Box', 'Mina', ...songs(['Box', 'Minako'], ['Box (Cover)', 'Mina']));
  none('!!!', '???', ...songs(['...', '---']));
});

test('finds the translation into the language', () => {
  const of = (language: string, ...codes: string[]) =>
    pickTranslation(
      codes.map((code) => ({ language: code })),
      language,
    )?.language;

  expect(of('en', 'romanization', 'de', 'en')).toBe('en');
  expect(of('pt-BR', 'pt')).toBe('pt');
  expect(of('pt-BR', 'pt', 'pt-br')).toBe('pt-br');
  expect(of('nb', 'no')).toBe('no');
  expect(of('zh-TW', 'zh-Hans', 'zh-Hant')).toBe('zh-Hant');
  expect(of('zh-CN', 'zh-Hant')).toBeUndefined();
  expect(of('fr', 'romanization', 'de')).toBeUndefined();
});

const original = `[Verse 1: Mina]
red apples fall down
seven boats sail north
the clock is asleep
[Chorus]
hello (hello)
paper moon above
[Verse 2]
green stairs lead nowhere
my hat has a hole
[Chorus]
hello (hello)
paper moon above`;

const inOrder = [
  'Red apples fall down',
  'Seven boats sail north, the clock is asleep',
  'Hello',
  'Paper moon above!',
  'Green stairs lead nowhere',
  'My hat has a hole',
];

test('finds the lines, also two in one', () => {
  const translation = `[Strophe 1: Mina]
Äpfel
Boote
Uhr
[Refrain]
Hallo
Mond
[Strophe 2]
Treppen
Hut
[Refrain]
Hallo
Mond`;

  expect([...matchTranslation(inOrder, original, translation)]).toEqual([
    ['Red apples fall down', 'Äpfel'],
    ['Seven boats sail north, the clock is asleep', 'Boote Uhr'],
    ['Hello', 'Hallo'],
    ['Paper moon above!', 'Mond'],
    ['Green stairs lead nowhere', 'Treppen'],
    ['My hat has a hole', 'Hut'],
  ]);
});

test('takes only the certain lines of a part with another length', () => {
  const translation = `[Verse 1]
Äpfel
Boote und Uhr
[Chorus]
Hallo
Mond
[Verse 2]
Treppen
Hut`;

  // The second chorus is missing, the first verse has a line less
  expect([...matchTranslation(inOrder, original, translation)]).toEqual([
    ['Hello', 'Hallo'],
    ['Paper moon above!', 'Mond'],
    ['Green stairs lead nowhere', 'Treppen'],
    ['My hat has a hole', 'Hut'],
  ]);
});

test('matches parts whose header is missing on one side', () => {
  const translation = `Äpfel
Boote
Uhr
Hallo
Mond

Treppen
Hut

Hallo
Mond`;

  const found = matchTranslation(inOrder, original, translation);
  expect(found.get('Hello')).toBe('Hallo');
  expect(found.get('My hat has a hole')).toBe('Hut');
  expect(found.size).toBe(6);
});

test('does not guess which part is which', () => {
  // Either of the two could be missing
  const found = matchTranslation(
    ['one tree', 'two cups', 'three keys'],
    'one tree\n\ntwo cups\n\nthree keys',
    'Baum\n\nSchlüssel',
  );
  expect(found.size).toBe(0);
});

test('uses lines that stay the same to find those around them', () => {
  const lines = ['ichi', 'ni ni', 'shine on me', 'san san', 'shi shi'];
  const found = matchTranslation(
    lines,
    lines.join('\n'),
    'one and\nmore\nthan two\nshine on me\nthree\nfour',
  );
  // The same line needs no translation
  expect([...found]).toEqual([
    ['san san', 'three'],
    ['shi shi', 'four'],
  ]);
});

test('is no translation if the lyrics are of something else', () => {
  const others = ['Red apples fall down', 'cold tea', 'old shoe', 'big door'];
  expect(matchTranslation(others, original, original).size).toBe(0);
  expect(matchTranslation([], original, original).size).toBe(0);
  expect(matchTranslation(['♪'], original, original).size).toBe(0);
  expect(matchTranslation(inOrder, original, '').size).toBe(0);
  expect(matchTranslation(inOrder, '', '').size).toBe(0);
});

test('finds the lines between those of another language', () => {
  const lines = ['ichi', 'ni ni', 'san san'];
  const found = matchTranslation(
    lines.flatMap((line, at) => [line, `their own words ${at}`]),
    lines.join('\n'),
    'one\ntwo\nthree',
  );
  expect([...found.keys()]).toEqual(lines);
});

test('tells apart the halves of a line and a line', () => {
  const found = matchTranslation(
    [
      'seven boats',
      'sail north',
      'green stairs lead nowhere',
      'my hat has a hole',
      'the clock is asleep',
    ],
    'seven boats sail north\ngreen stairs lead nowhere\nmy hat has a hole\nthe clock is asleep',
    'Boote\nTreppen\nHut\nUhr',
  );
  expect([...found.values()]).toEqual(['Treppen', 'Hut', 'Uhr']);
});
