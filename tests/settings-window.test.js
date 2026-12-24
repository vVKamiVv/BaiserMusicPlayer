import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { test, expect, _electron as electron } from '@playwright/test';

const appPath = path.resolve(import.meta.dirname, '..');

test('The settings window and the menu change the same settings', async () => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bmp-test-'));
  // With settings, so that the window of the first start stays away
  fs.writeFileSync(path.join(profile, 'config.json'), '{}');
  const app = await electron.launch({
    cwd: appPath,
    args: [appPath, `--user-data-dir=${profile}`, '--mute-audio'],
  });

  try {
    const player = await app.firstWindow();
    const inMenu = (id, action = 'read') =>
      app.evaluate(
        ({ Menu }, [id, action]) => {
          const entry = Menu.getApplicationMenu()?.getMenuItemById(id);
          if (action === 'click') entry.click(entry, undefined, {});
          // Without a submenu, the entry itself switches the plugin on
          return !!(entry?.submenu?.items[0] ?? entry)?.checked;
        },
        [id, action],
      );
    const saved = () =>
      JSON.parse(fs.readFileSync(path.join(profile, 'config.json'), 'utf-8'));

    await expect
      .poll(() =>
        app.evaluate(
          ({ Menu }) =>
            !!Menu.getApplicationMenu()?.getMenuItemById('settings'),
        ),
      )
      .toBe(true);
    const [settings] = await Promise.all([
      // The developer tools open as a window too
      app.waitForEvent('window', (win) => win.url().startsWith('data:')),
      inMenu('settings', 'click'),
    ]);
    const card = (name) =>
      settings.locator('article').filter({
        has: settings.locator('.name', { hasText: name }),
      });
    const sleepTimer = card('Sleep Timer').getByRole('switch');

    // From the window to the menu
    await settings.getByRole('button', { name: 'Playback' }).click();
    await expect(sleepTimer).not.toBeChecked();
    await sleepTimer.click();
    await expect.poll(() => inMenu('plugin:sleep-timer')).toBe(true);
    expect(saved().plugins['sleep-timer'].enabled).toBe(true);

    // From the menu to the window
    await inMenu('plugin:sleep-timer', 'click');
    await expect(sleepTimer).not.toBeChecked();

    // An option of a plugin, found by its name
    await card('Disable Autoplay').getByRole('switch').click();
    await settings.getByRole('searchbox').fill('only on startup');
    await expect(settings.locator('article:visible')).toHaveCount(1);
    await settings
      .getByRole('switch', { name: 'Applies only on startup' })
      .click();
    await expect
      .poll(() => saved().plugins['disable-autoplay'].applyOnce)
      .toBe(true);

    // A setting of the app itself
    await settings.getByRole('searchbox').fill('');
    await settings.getByRole('button', { name: 'General' }).click();
    await settings
      .getByRole('combobox', { name: 'Starting page' })
      .selectOption('Explore');
    await expect.poll(() => saved().options.startingPage).toBe('Explore');

    // The quick menu has what is pinned, and nothing else
    const press = (window, name) =>
      window.getByRole('button', { name }).click();
    await settings.getByRole('button', { name: 'Playback' }).click();
    await press(settings, 'Pin to the quick menu: Applies only on startup');
    await press(settings, 'Pin to the quick menu: Playback Speed');
    await expect
      .poll(() => saved().options.quickMenu.map(({ plugin }) => plugin))
      .toEqual([
        'sleep-timer',
        'normalize-volume',
        'mini-player',
        'disable-autoplay',
      ]);
    const [quick] = await Promise.all([
      app.waitForEvent('window', (win) => win.url().startsWith('data:')),
      inMenu('quick-menu', 'click'),
    ]);
    await expect(quick.getByRole('switch')).toHaveCount(4);
    await quick.getByRole('switch', { name: 'Sleep Timer' }).click();
    await expect.poll(() => inMenu('plugin:sleep-timer')).toBe(true);
    await expect(sleepTimer).toBeChecked();
    await quick.keyboard.press('Escape').catch(() => {});
    await expect.poll(() => quick.isClosed()).toBe(true);

    // YouTube's page can't get into the window that is in front
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()
        // The quick menu can still be closing
        .filter(({ webContents }) => !webContents.isDestroyed())
        .find((window) => window.webContents.getURL().startsWith('data:'))
        .focus(),
    );
    await Promise.all([
      player.waitForNavigation(),
      player.evaluate(() => globalThis.reload()),
    ]);
    expect(settings.url()).toMatch(/^data:/);
    await expect(sleepTimer).toBeChecked();

    // The window says when a restart is needed, and no longer once it isn't
    await card('Crossfade').getByRole('switch').click();
    await expect(settings.getByRole('status')).toContainText('Crossfade');
    await card('Crossfade').getByRole('switch').click();
    await expect(settings.getByRole('status')).toBeHidden();
  } finally {
    await app.close();
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
  }
});
