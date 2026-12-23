// The list mode of the ad blocker used to stay on once it had been on, even with the plugin switched off.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { test, expect, _electron as electron } from '@playwright/test';

const appPath = path.resolve(import.meta.dirname, '..');

test('The blocklists can be switched on and off while the app runs', async () => {
  test.setTimeout(90_000);

  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bmp-test-'));
  fs.writeFileSync(
    path.join(profile, 'config.json'),
    JSON.stringify({ plugins: { 'do-not-track': { enabled: true } } }),
  );
  const app = await electron.launch({
    cwd: appPath,
    args: [appPath, `--user-data-dir=${profile}`, '--mute-audio'],
  });

  try {
    const page = await app.firstWindow();
    await page.waitForLoadState('domcontentloaded');
    // A list with one rule instead of the real ones
    await app.evaluate(({ net }) => {
      net.fetch = async (url) =>
        new Response(
          url.endsWith('resources.json')
            ? '{"scriptlets":[],"redirects":[]}'
            : '||example.com^',
        );
    });

    const press = (label) =>
      app.evaluate(({ Menu }, wanted) => {
        const plugin = Menu.getApplicationMenu()
          .items.flatMap((item) => item.submenu?.items ?? [])
          .find((item) => item.label === 'Ad Blocker');
        const inside = (items) =>
          items.flatMap((item) => [item, ...inside(item.submenu?.items ?? [])]);
        // Without a submenu, the entry itself switches the plugin on
        const entries = plugin.submenu ? inside(plugin.submenu.items) : [plugin];
        const entry = wanted
          ? entries.find((item) => item.label === wanted)
          : entries[0];
        entry.click(entry, undefined, {});
      }, label);
    const loads = (url, options) =>
      page.evaluate(
        ([url, options]) =>
          fetch(url, options).then(
            () => true,
            () => false,
          ),
        [url, options],
      );
    const listed = () => loads('https://example.com/', { mode: 'no-cors' });
    const becomes = (blocked, message) =>
      expect.poll(listed, { message, timeout: 20_000 }).toBe(!blocked);

    await becomes(false, 'only in the player');
    await press('With blocklists');
    await becomes(true, 'with blocklists');
    await press('In player');
    await becomes(false, 'back to the player');
    await press('With blocklists');
    await becomes(true, 'with blocklists again');
    await press();
    await becomes(false, 'plugin off');
    await press();
    await becomes(true, 'plugin on again');

    // Readable only because the app itself adds a header to the answer
    expect(await loads('https://www.gstatic.com/robots.txt')).toBe(true);
  } finally {
    await app.close();
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
  }
});
