import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { test, expect, _electron as electron } from '@playwright/test';

const appPath = path.resolve(import.meta.dirname, '..');

test('The title bar menu still works after an option made the menu again', async () => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bmp-test-'));
  fs.writeFileSync(
    path.join(profile, 'config.json'),
    JSON.stringify({ plugins: { 'in-app-menu': { enabled: true } } }),
  );
  const app = await electron.launch({
    cwd: appPath,
    args: [appPath, `--user-data-dir=${profile}`, '--mute-audio'],
  });

  try {
    const player = await app.firstWindow();
    const buttons = player.locator('#ytmd-title-bar-main-panel > li');
    const entry = (name) =>
      player.locator('ul[data-ytmd-sub-panel] > li').filter({ hasText: name });
    const saved = () =>
      JSON.parse(fs.readFileSync(path.join(profile, 'config.json'), 'utf-8'))
        .options;
    // The message after choosing a language would wait for an answer
    await app.evaluate(({ dialog }) => {
      dialog.showMessageBox = () => Promise.resolve({ response: 1 });
    });

    await buttons.filter({ hasText: 'Options' }).click();
    await entry('(Language)').hover();
    await entry('German (').click();
    await expect(buttons.filter({ hasText: 'Einstellungen' })).toBeVisible();

    const onTop = entry('Immer im Vordergrund');
    for (const on of [true, false, true]) {
      await onTop.click();
      await expect.poll(() => saved().alwaysOnTop).toBe(on);
    }
  } finally {
    await app.close();
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
  }
});
