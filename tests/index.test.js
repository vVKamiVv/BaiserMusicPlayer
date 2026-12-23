import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { test, expect, _electron as electron } from '@playwright/test';

const appPath = path.resolve(import.meta.dirname, '..');

test('BaiserMusicPlayer - With default settings, app is launched and visible', async () => {
  // Not the folder of the installed app: that one holds the user's own account
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bmp-test-'));
  const app = await electron.launch({
    cwd: appPath,
    args: [
      appPath,
      `--user-data-dir=${profile}`,
      '--no-sandbox',
      '--disable-gpu',
      '--whitelisted-ips=',
      '--disable-dev-shm-usage',
    ],
  });

  const window = await app.firstWindow();

  const consentForm = await window.$(
    "form[action='https://consent.\u0079\u006f\u0075\u0074\u0075\u0062\u0065.com/save']",
  );
  if (consentForm) {
    await consentForm.click('button');
  }

  const url = window.url();
  expect(
    url.startsWith(
      'https://music.\u0079\u006f\u0075\u0074\u0075\u0062\u0065.com',
    ),
  ).toBe(true);

  // The bridge script loaded in the sandbox, and it refuses what the page has no business with
  const send = (channel) =>
    window.evaluate((name) => {
      try {
        globalThis.ipcRenderer.send(name);
        return 'sent';
      } catch (error) {
        return error.message;
      }
    }, channel);
  await expect.poll(() => send('window-is-maximized')).toBe('sent');
  expect(await send('peard:restart')).toContain('may not use this command');

  await app.close();
  fs.rmSync(profile, { recursive: true, force: true });
});
