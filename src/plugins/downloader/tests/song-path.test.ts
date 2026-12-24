import path from 'node:path';

import { expect, test } from '@playwright/test';

import { fillPattern, songFolder, type SongValues } from '../main/song-path';

const all: SongValues = {
  artist: 'Beyoncé',
  album: 'I Am…',
  title: 'Halo',
  year: '2008',
  track: '03',
  playlist: 'Party',
};
const without = (...names: (keyof SongValues)[]) => ({
  ...all,
  ...Object.fromEntries(names.map((name) => [name, undefined])),
});

test('every placeholder gets its value', () => {
  expect(
    fillPattern(
      '{track}. {Artist} - {title} ({album}, {year}) {playlist}',
      all,
    ),
  ).toBe('03. Beyoncé - Halo (I Am…, 2008) Party');
  // Only once: a title can't bring its own placeholders
  expect(fillPattern('{title}', { ...all, title: '{artist}' })).toBe(
    '{artist}',
  );
  expect(fillPattern('{genre} {title}', all)).toBe('{genre} Halo');
});

test('empty values leave no separators behind', () => {
  const cases: [string, SongValues, string][] = [
    ['{track} {title}', without('track'), 'Halo'],
    ['{artist} - {title}', without('artist'), 'Halo'],
    ['{track}. {artist} - {title}', without('track'), 'Beyoncé - Halo'],
    ['{track}. {artist} - {title}', without('track', 'artist'), 'Halo'],
    ['{artist} - {album} - {title}', without('album'), 'Beyoncé - Halo'],
    [
      '{artist} - {album} - {year} - {title}',
      without('album', 'year'),
      'Beyoncé - Halo',
    ],
    ['{artist} ({year}) - {title}', without('year'), 'Beyoncé - Halo'],
    ['{title} ({album}, {year})', without('year'), 'Halo (I Am…)'],
    ['{title} ({album}, {year})', without('album'), 'Halo (2008)'],
    ['{title} ({album}, {year})', without('album', 'year'), 'Halo'],
    ['[{year}] {album}', without('year'), 'I Am…'],
    ['{artist} - {title}', without('artist', 'title'), ''],
    ['', all, ''],
  ];
  for (const [pattern, values, expected] of cases) {
    expect(fillPattern(pattern, values), pattern).toBe(expected);
  }
  // Separators in the values themselves stay
  expect(fillPattern('{track} {title}', { title: '- (Intro) -' })).toBe(
    '- (Intro) -',
  );
});

const root = path.resolve('downloads');
const folder = (pattern: string, values: SongValues = all) =>
  path.relative(root, songFolder(root, pattern, values)).split(path.sep);

test('folders follow the pattern', () => {
  expect(folder('{artist}/{year} {album}')).toEqual(['Beyoncé', '2008 I Am…']);
  expect(folder('{artist}\\{album}/', without('album'))).toEqual(['Beyoncé']);
  expect(songFolder(root, '{album}', {})).toBe(root);
});

test('folders are safe on Windows and stay in the download folder', () => {
  expect(folder('{artist}/{album}', { artist: 'AC/DC', album: 'CON' })).toEqual(
    ['AC_DC', 'CON_'],
  );
  expect(folder('{artist}', { artist: 'Vol. 1. ' })).toEqual(['Vol. 1']);

  const long = folder('{artist}', { artist: `Mr. ${'x'.repeat(300)}` })[0];
  expect(long).toMatch(/^Mr\. x+$/);
  expect(long).toHaveLength(80);

  for (const name of [
    '..',
    '../..',
    '..\\..',
    '/',
    'C:\\Windows',
    '.. ',
    '.',
  ]) {
    for (const [pattern, values] of [
      ['{artist}/{album}', { artist: name, album: name }],
      [name, all],
    ] as const) {
      const parts = folder(pattern, values);
      expect(parts, name).not.toContain('..');
      expect(path.isAbsolute(parts.join(path.sep)), name).toBe(false);
    }
  }
});
