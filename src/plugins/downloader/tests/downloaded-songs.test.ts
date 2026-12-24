import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { expect, test } from '@playwright/test';

import {
  getDownloadedSongs,
  rememberDownloadedSong,
} from '../main/downloaded-songs';

test('songs are remembered for each playlist, also after a damaged file', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bmp-downloaded-'));
  const file = path.join(dir, 'songs.json');
  const known = (playlist: string) => [...getDownloadedSongs(file, playlist)];

  try {
    expect(known('PL1')).toEqual([]);

    rememberDownloadedSong(file, 'PL1', 'a');
    rememberDownloadedSong(file, 'PL1', 'b');
    rememberDownloadedSong(file, 'PL1', 'a');
    rememberDownloadedSong(file, 'PL2', 'a');
    expect(known('PL1')).toEqual(['a', 'b']);
    expect(known('PL2')).toEqual(['a']);

    for (const damaged of ['{"PL1":["a"', '{"PL1":"a"}', '[]', 'null']) {
      fs.writeFileSync(file, damaged);
      expect(known('PL1'), damaged).toEqual([]);
      rememberDownloadedSong(file, 'PL1', 'c');
      expect(known('PL1'), damaged).toEqual(['c']);
    }
    expect(fs.readdirSync(dir)).toEqual(['songs.json']);
  } finally {
    fs.rmSync(dir, { recursive: true });
  }
});
