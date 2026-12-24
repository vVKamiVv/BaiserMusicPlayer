import fs from 'node:fs';
import path from 'node:path';

import { expect, test } from '@playwright/test';

import {
  createPortableFolder,
  getPortableExe,
  isInstalledCopy,
  removeLeftovers,
} from '../src/config/portable';

test('only our own portable .exe counts', () => {
  const file = 'E:\\BMP\\BaiserMusicPlayer 0.1.0.exe';
  const env = (name?: string) => ({
    PORTABLE_EXECUTABLE_APP_FILENAME: name,
    PORTABLE_EXECUTABLE_FILE: file,
  });

  expect(getPortableExe(env('baiser-music-player'))).toBe(file);
  // Started by another portable app, or not portable at all
  expect(getPortableExe(env('ueli'))).toBeUndefined();
  expect(getPortableExe({})).toBeUndefined();
});

test('only a copy from the installer may update itself', () => {
  const folder = test.info().outputPath('BaiserMusicPlayer');
  const exe = path.join(folder, 'BaiserMusicPlayer.exe');
  fs.mkdirSync(folder, { recursive: true });

  // The portable version, or an unpacked one
  expect(isInstalledCopy(exe)).toBe(false);
  fs.writeFileSync(path.join(folder, 'Uninstall BaiserMusicPlayer.exe'), '');
  expect(isInstalledCopy(exe)).toBe(true);
});

test('the data folder is next to the .exe, and what is in it stays', () => {
  const folder = test.info().outputPath('stick');
  const data = path.join(folder, 'BaiserMusicPlayer Data');
  const exe = path.join(folder, 'BMP.exe');

  expect(createPortableFolder(exe)).toBe(data);
  fs.writeFileSync(path.join(data, 'config.json'), '{}');
  createPortableFolder(exe);
  expect(fs.readdirSync(data)).toEqual(['config.json']);
});

test('refuses when it cannot write there', () => {
  const folder = test.info().outputPath('stick');
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, 'BaiserMusicPlayer Data'), 'a file');

  expect(() => createPortableFolder(path.join(folder, 'BMP.exe'))).toThrow();
});

const unpack = (name: string, exe = 'BMP.exe') => {
  const app = test.info().outputPath('temp', name, 'app');
  fs.mkdirSync(app, { recursive: true });
  fs.writeFileSync(path.join(app, exe), '');
  return path.join(app, exe);
};
const unpacked = () => fs.readdirSync(test.info().outputPath('temp'));

test('removes old unpacked copies, but nothing else', async () => {
  const running = unpack('nsA1.tmp');
  unpack('nsB2.tmp');
  unpack('nsC3.tmp', 'Other.exe');
  unpack('music');

  await removeLeftovers(running, fs.promises);
  expect(unpacked()).toEqual(['music', 'nsA1.tmp', 'nsC3.tmp']);
});

test('leaves a copy that still runs', async () => {
  test.skip(
    process.platform !== 'win32',
    'The portable version is for Windows',
  );
  const running = unpack('nsA1.tmp');
  const other = fs.openSync(unpack('nsB2.tmp'), 'r');

  await removeLeftovers(running, fs.promises);
  fs.closeSync(other);
  expect(unpacked()).toEqual(['nsA1.tmp', 'nsB2.tmp']);
  expect(fs.existsSync(test.info().outputPath('temp', 'nsB2.tmp', 'app'))).toBe(
    true,
  );
});
