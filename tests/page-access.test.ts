import { readFileSync } from 'node:fs';

import { expect, test } from '@playwright/test';
import { globSync } from 'glob';

import { isPageCommand, opensInBrowser } from '../src/page-access';
import { DownloaderIPC } from '../src/plugins/downloader/types';

test('refuses commands that are not on the list', () => {
  for (const channel of [
    'peard:reload',
    'peard:get-page-config',
    'get-renderer-script',
    'settings:restart',
    'xpeard:volume-changed',
    'peard:volume-changed\npeard:reload',
    // Would pass as text the first time and turn into something else later
    { toString: () => 'peard:volume-changed' },
  ]) {
    expect(isPageCommand(channel, true), String(channel)).toBe(false);
  }
});

test('needs a click or key press for the menu and downloads', () => {
  expect(isPageCommand('peard:menu-event', false)).toBe(false);
  expect(isPageCommand('peard:menu-event', true)).toBe(true);
});

// A new plugin, or one that came with an update of Pear, may bring a new command
test('allows every command that our own page code uses', () => {
  const used = new Set<string>(
    Object.values(DownloaderIPC).filter((name) => name !== DownloaderIPC.state),
  );
  for (const file of globSync('src/**/*.{ts,tsx}', { posix: true })) {
    if (file.endsWith('/preload.ts')) continue;
    // Pages of BMP itself, with messages that YouTube's page can't send
    if (file.startsWith('src/settings/')) continue;
    // `ipc.send` in other files goes from the app to the page
    const sender = file.includes('renderer')
      ? /(?:ipc|ipcRenderer)\??\.(?:send|invoke)\(\s*'([^']+)'/g
      : /(?:ipcRenderer\.(?:send|invoke)|ipc\??\.invoke)\(\s*'([^']+)'/g;
    for (const [, name] of readFileSync(file, 'utf8').matchAll(sender)) {
      used.add(name);
    }
  }

  expect(used.size).toBeGreaterThan(40);
  expect([...used].filter((name) => !isPageCommand(name, true))).toEqual([]);
  expect(isPageCommand('peard:search-results:12', false)).toBe(true);
});

test('opens other websites in the normal browser', () => {
  for (const link of [
    'https://genius.com/some-song',
    'http://example.com/?a=https://www.youtube.com',
    'https://youtube.com.example.com/',
    'https://notyoutube.com/',
    'https://www.youtube.com/redirect?q=https%3A%2F%2Fexample.com',
    'https://www.google.com/url?q=https://example.com',
  ]) {
    expect(opensInBrowser(link), link).toBe(true);
  }
  for (const link of [
    'https://music.youtube.com/watch?v=x',
    'https://accounts.google.com/',
    'about:blank',
    'file:///C:/Windows/notepad.exe',
    'custom-app://start',
  ]) {
    expect(opensInBrowser(link), link).toBe(false);
  }
});
