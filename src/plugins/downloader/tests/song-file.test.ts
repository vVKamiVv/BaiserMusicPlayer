import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { expect, test } from '@playwright/test';
import NodeID3 from 'node-id3';

import { findSongFile, saveFile, songUrl } from '../main/song-file';

const first = 'aaaaaaaaaaa';
const second = 'bbbbbbbbbbb';

let dir: string;
test.beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bmp-song-file-'));
});
test.afterEach(() => fs.rmSync(dir, { recursive: true }));

const find = (videoId: string, name = 'Halo', skipExisting = false) => {
  const file = findSongFile(dir, name, 'mp3', videoId, skipExisting);
  return { ...file, path: path.basename(file.path) };
};
const download = (videoId: string, name?: string) => {
  const file = find(videoId, name).path;
  const tags = { title: 'Halo', audioSourceUrl: songUrl(videoId) };
  saveFile(path.join(dir, file), NodeID3.write(tags, Buffer.from('sound')));
  return file;
};

test('songs with the same name get their own files', () => {
  expect(download(first)).toBe('Halo.mp3');
  expect(download(second)).toBe('Halo [bbbbbbbbbbb].mp3');
  expect(download(first, 'Halo (Live)')).toBe('Halo (Live).mp3');

  // Again: each song finds its own file, with and without the skip option
  for (const skip of [true, false]) {
    expect(find(first, 'Halo', skip)).toEqual({
      path: 'Halo.mp3',
      exists: true,
    });
    expect(find(second, 'Halo', skip)).toEqual({
      path: 'Halo [bbbbbbbbbbb].mp3',
      exists: true,
    });
    expect(find('ccccccccccc', 'Halo', skip)).toEqual({
      path: 'Halo [ccccccccccc].mp3',
      exists: false,
    });
  }
});

test('a file of an unknown song is skipped, but never overwritten', () => {
  fs.writeFileSync(path.join(dir, 'Halo.mp3'), 'from an older version');

  expect(find(first, 'Halo', true)).toEqual({ path: 'Halo.mp3', exists: true });
  expect(download(first)).toBe('Halo [aaaaaaaaaaa].mp3');
  expect(download(first)).toBe('Halo [aaaaaaaaaaa].mp3');
  expect(fs.readFileSync(path.join(dir, 'Halo.mp3'), 'utf8')).toBe(
    'from an older version',
  );
});

test('illegal characters and long names still give a usable file', () => {
  expect(download(first, 'AC/DC: "Live"?')).not.toMatch(/[/:"?]/);

  const long = 'x'.repeat(300);
  expect(download(first, long)).toMatch(/^x+\.mp3$/);
  expect(download(second, long)).toMatch(/^x+ \[bbbbbbbbbbb\]\.mp3$/);
});

test('a failed write leaves neither a damaged nor a temporary file', () => {
  const file = path.join(dir, 'Halo.mp3');
  // A folder in the way fails the last step on every system
  fs.mkdirSync(path.join(file, 'inside'), { recursive: true });
  expect(() => saveFile(file, Buffer.from('sound'))).toThrow();
  expect(fs.readdirSync(dir)).toEqual(['Halo.mp3']);
});

test('a failed write keeps the file that was there', () => {
  const file = path.join(dir, 'Halo.mp3');
  fs.writeFileSync(file, 'good');
  fs.mkdirSync(`${file}.part`); // so that nothing can be written there
  expect(() => saveFile(file, Buffer.from('sound'))).toThrow();
  expect(fs.readFileSync(file, 'utf8')).toBe('good');
});
