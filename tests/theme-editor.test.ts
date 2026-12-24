import fs from 'node:fs';
import path from 'node:path';

import { expect, test } from '@playwright/test';

import {
  cleanValues,
  findProblems,
  isFontName,
  isPicture,
  presets,
  readPicture,
  readValues,
  toCss,
} from '../src/themes/made';

const nocturne = fs.readFileSync(
  path.resolve(import.meta.dirname, '../src/themes/baiser-nocturne.css'),
  'utf-8',
);
const parts = { base: '/* base */', picture: '/* picture */', fonts: nocturne };
const picture = 'data:image/jpeg;base64,/9j/4AAQ+Zg==';

test('a theme can be opened again from its own CSS', () => {
  const css = toCss(presets.nocturne, picture, parts).join('\n');
  expect(readValues(css)).toEqual(presets.nocturne);
  expect(readPicture(css)).toBe(picture);
  // As some editors save it
  expect(readValues(`\uFEFF${css.replaceAll('\n', '\r\n')}`)).toEqual(
    presets.nocturne,
  );
  // The values are found in the part of the file that the menu reads
  expect(readValues(css.slice(0, 2048))).toEqual(presets.nocturne);

  expect(readValues(nocturne)).toBeUndefined();
  expect(readValues(css.replace('{"', '{'))).toBeUndefined();
  expect(readPicture(toCss(presets.dark, '', parts).join('\n'))).toBe('');
});

test('a comment changed by hand puts nothing else into the CSS', () => {
  const evil = '"; } body { display: none } /*';
  const css = toCss(presets.nocturne, '', parts)
    .join('\n')
    .replace(
      JSON.stringify(presets.nocturne),
      JSON.stringify({
        ...presets.nocturne,
        background: 'red; } body { display: none }',
        text: '#FFFFFF',
        radius: '1px; }',
        blur: 9999,
        dim: -1,
        font: evil.replace('/*', ''),
        more: 1,
      }),
    );
  expect(readValues(css)).toEqual({
    ...presets.nocturne,
    background: presets.dark.background,
    text: '#ffffff',
    radius: presets.dark.radius,
    blur: presets.dark.blur,
    dim: presets.dark.dim,
    font: '',
  });
  for (const nothing of [undefined, null, 'text', 5, []]) {
    expect(cleanValues(nothing)).toEqual(presets.dark);
  }

  expect(isFontName('Yu Gothic UI')).toBe(true);
  expect(isFontName('ＭＳ Ｐゴシック')).toBe(true);
  for (const name of ['', ' ', evil, "a'b", 'a\\', 'a\nb', 'a*/']) {
    expect(isFontName(name)).toBe(false);
  }
  expect(isPicture(picture)).toBe(true);
  for (const data of [
    undefined,
    '',
    'https://example.com/a.jpg',
    'data:image/svg+xml;base64,AAAA',
    `${picture}") ; } body { } a { b: url("`,
    `data:image/jpeg;base64,${'A'.repeat(2_000_000)}`,
  ]) {
    expect(isPicture(data)).toBe(false);
  }
});

test('only the parts that a theme needs are in it', () => {
  expect(toCss(presets.dark, '', parts)).toHaveLength(1);
  const [, font] = toCss(presets.nocturne, '', parts);
  // Two alphabets of it, and not the other font
  expect(font.match(/@font-face/g)).toHaveLength(2);
  expect(font).not.toContain('JetBrains');
  const [, installed] = toCss({ ...presets.dark, font: 'Arial' }, '', parts);
  expect(installed).not.toContain('@font-face');
  expect(installed).toContain('font-family: "Arial", ');
});

test('colours that are hard to read get a warning', () => {
  expect(findProblems(presets.dark)).toEqual([]);
  expect(findProblems(presets.nocturne)).toEqual([]);
  // Only on the surfaces
  expect(findProblems({ ...presets.dark, surface: '#dddddd' })).toEqual([
    'text',
    'quiet',
  ]);
  expect(findProblems({ ...presets.dark, quiet: '#555555' })).toEqual([
    'quiet',
  ]);
  expect(
    findProblems({
      ...presets.dark,
      background: '#ffffff',
      surface: '#eeeeee',
      text: '#111111',
      quiet: '#444444',
    }),
  ).toEqual(['light']);
});

test('the rules of a theme only use names that exist', () => {
  const read = (name: string) =>
    fs.readFileSync(
      path.resolve(import.meta.dirname, '../src/themes', name),
      'utf-8',
    );
  const css = toCss(presets.nocturne, picture, {
    base: read('made.css'),
    picture: read('made-picture.css'),
    fonts: nocturne,
  }).join('\n');
  const used = css.match(/(?<=var\(\s*)--(?:theme|bmp)-[\w-]+/g) ?? [];
  expect(used.length).toBeGreaterThan(20);
  for (const name of new Set(used)) expect(css).toContain(`${name}:`);
});
