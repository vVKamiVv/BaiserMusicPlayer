import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { test, expect, _electron as electron } from '@playwright/test';

const appPath = path.resolve(import.meta.dirname, '..');

test('Themes switch on and off without a restart', async () => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bmp-test-'));
  const folder = path.join(profile, 'themes');
  const source = path.join(profile, 'Blue.css');
  fs.writeFileSync(source, 'html { --test-theme: blue; }');
  // With settings, so that the window of the first start stays away
  fs.writeFileSync(path.join(profile, 'config.json'), '{}');
  const app = await electron.launch({
    cwd: appPath,
    args: [appPath, `--user-data-dir=${profile}`, '--mute-audio'],
  });

  try {
    const player = await app.firstWindow();
    const shown = () =>
      player.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue(
          '--test-theme',
        ),
      );
    const own = 'Baiser Nocturne: false';
    /** The theme entries, after a click on one of them */
    const themes = (click) =>
      app.evaluate(({ Menu }, click) => {
        const find = (items) =>
          items
            .map((item) =>
              item.label === 'Theme'
                ? item
                : find(item.submenu ? item.submenu.items : []),
            )
            .find(Boolean);
        const entries =
          find(Menu.getApplicationMenu()?.items ?? [])?.submenu.items ?? [];
        entries.find(({ label }) => label === click)?.click();
        return entries
          .filter(({ type }) => type === 'checkbox')
          .map(({ label, checked }) => `${label}: ${checked}`);
      }, click);
    const importFile = (...files) =>
      app
        .evaluate(({ dialog }, filePaths) => {
          dialog.showOpenDialog = () => Promise.resolve({ filePaths });
          dialog.showErrorBox = (title) => (globalThis.importError = title);
        }, files)
        .then(() => themes('Import custom CSS file'));

    await expect
      .poll(() => app.evaluate(({ Menu }) => !!Menu.getApplicationMenu()))
      .toBe(true);
    await player.waitForLoadState();
    expect(await shown()).toBe('');

    // The app's own theme is there, off until chosen
    const background = () =>
      player.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const plain = await background();
    expect(await themes()).toEqual([own]);
    const [settings] = await Promise.all([
      // The developer tools open as a window too
      app.waitForEvent('window', (win) => win.url().startsWith('data:')),
      app.evaluate(({ Menu }) =>
        Menu.getApplicationMenu().getMenuItemById('settings').click(),
      ),
    ]);
    /** The background of the settings window, and what our test theme sets */
    const ownWindow = () =>
      settings.evaluate(() => [
        getComputedStyle(document.body).backgroundColor,
        getComputedStyle(document.documentElement).getPropertyValue(
          '--test-theme',
        ),
      ]);
    await expect.poll(ownWindow).toEqual(['rgb(18, 18, 18)', '']);
    await themes('Baiser Nocturne');
    await expect.poll(background).toBe('rgb(8, 10, 18)');
    await expect.poll(ownWindow).toEqual(['rgb(8, 10, 18)', '']);
    await player.reload();
    expect(await background()).toBe('rgb(8, 10, 18)');
    await themes('Baiser Nocturne');
    await expect.poll(background).toBe(plain);
    await expect.poll(ownWindow).toEqual(['rgb(18, 18, 18)', '']);

    // An import is added, and applies at once. One that fails says so, and
    // doesn't stop the others
    await importFile(path.join(profile, 'Gone.css'), source);
    await expect.poll(shown).toBe('blue');
    expect(await app.evaluate(() => globalThis.importError)).toBe('Gone.css');
    await expect.poll(() => themes()).toEqual([own, 'Blue: true']);
    // It is made for YouTube Music's page, so our own windows leave it out
    expect(await ownWindow()).toEqual(['rgb(18, 18, 18)', '']);

    // Another theme of the same name doesn't replace the first one
    fs.writeFileSync(source, 'html { --test-theme: navy; }');
    await importFile(source);
    await expect.poll(shown).toBe('navy');
    await expect
      .poll(() => themes())
      .toEqual([own, 'Blue (2): true', 'Blue: true']);
    // The same one again does nothing
    await importFile(source);
    expect(fs.readdirSync(folder)).toEqual(['Blue (2).css', 'Blue.css']);

    await themes('Blue (2)');
    await expect.poll(shown).toBe('blue');
    await themes('Blue');
    await expect.poll(shown).toBe('');
    await expect
      .poll(() => themes())
      .toEqual([own, 'Blue (2): false', 'Blue: false']);

    // It is still there after a reload, and says when its file is gone
    await themes('Blue');
    await expect.poll(shown).toBe('blue');
    await player.reload();
    expect(await shown()).toBe('blue');
    fs.rmSync(path.join(folder, 'Blue.css'));
    await themes('Blue (2)');
    await expect
      .poll(() => themes())
      .toEqual([own, 'Blue (2): true', 'Blue (file is missing): true']);
    await themes('Blue (file is missing)');
    await expect.poll(() => themes()).toEqual([own, 'Blue (2): true']);
    // Only the name is saved, since the portable version can move
    const config = fs.readFileSync(path.join(profile, 'config.json'), 'utf-8');
    expect(JSON.parse(config).options.themes).toEqual(['Blue (2).css']);
  } finally {
    await app.close();
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
  }
});
