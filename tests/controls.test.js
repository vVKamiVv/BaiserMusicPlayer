// Presses the app's own player controls on the live site and checks that each one had an effect.
// They find their buttons on YouTube's page, so they stop working silently when YouTube changes it.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';

import { test, expect, _electron as electron } from '@playwright/test';

const appPath = path.resolve(import.meta.dirname, '..');
const song = 'fJ9rUzIMcZQ';

const PLAYING = 1;
const PAUSED = 2;

test('Player controls have an effect', async () => {
  test.setTimeout(180_000);

  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bmp-test-'));
  // "Do Not Track" is the ad blocker. Off by default, and the player ignores most controls during an ad.
  fs.writeFileSync(
    path.join(profile, 'config.json'),
    JSON.stringify({ plugins: { 'do-not-track': { enabled: true } } }),
  );
  // NODE_ENV=test turns on a sandbox that the preload script can't load in, which leaves no controls to test.
  const { NODE_ENV: _, ...env } = process.env;
  const app = await electron.launch({
    cwd: appPath,
    args: [appPath, `--user-data-dir=${profile}`, '--mute-audio'],
    env,
  });

  try {
    const page = await app.firstWindow();
    await page.waitForLoadState('domcontentloaded');
    await page.goto(
      `https://music.youtube.com/watch?v=${song}&list=RDAMVM${song}`,
    );

    const press = (channel, ...args) =>
      app.evaluate(
        ({ BrowserWindow }, message) =>
          BrowserWindow.getAllWindows()[0].webContents.send(...message),
        [`peard:${channel}`, ...args],
      );
    const player = (method) =>
      page.evaluate(
        (name) => document.querySelector('#movie_player')?.[name]?.(),
        method,
      );
    const songId = async () => (await player('getVideoData'))?.video_id;
    const queue = () =>
      page.evaluate(() => {
        const { queue } = document
          .querySelector('#queue')
          .queue.store.store.getState();
        return {
          repeat: queue.repeatMode,
          order: queue.items
            .map((item) => {
              const { playlistPanelVideoRenderer: plain, ...rest } = item;
              const renderer =
                plain ??
                rest.playlistPanelVideoWrapperRenderer?.primaryRenderer
                  .playlistPanelVideoRenderer;
              return renderer?.videoId;
            })
            .join(),
        };
      });
    const becomes = (read, message) =>
      expect.poll(read, { message, timeout: 20_000 });

    await becomes(() => player('getPlayerState'), 'song starts').toBe(PLAYING);
    await becomes(songId, 'the right song plays').toBe(song);
    await becomes(
      async () => (await queue()).order.split(',').length,
      'queue fills',
    ).toBeGreaterThan(5);

    // YouTube picks the old or the new player at random for each new profile. Shown when a check fails.
    test.info().annotations.push({
      type: 'player',
      description: await page.evaluate(() =>
        document.querySelector('ytmusic-miniplayer') ? 'new' : 'old',
      ),
    });

    await press('pause');
    await becomes(() => player('getPlayerState'), 'pause').toBe(PAUSED);
    await press('play');
    await becomes(() => player('getPlayerState'), 'play').toBe(PLAYING);

    // What other apps are told. It isn't always getVolume(): on the old player a loudness curve makes 40 play at 13.
    await app.evaluate(({ ipcMain }) => {
      ipcMain.on('peard:volume-changed', (_, volume) => {
        globalThis.reportedVolume = volume.state;
      });
    });
    await press('setup-volume-changed-listener');
    await press('update-volume', 40);
    await becomes(
      () => app.evaluate(() => globalThis.reportedVolume),
      'volume is reported',
    ).toBe(40);
    await becomes(() => player('getVolume'), 'volume').toBeLessThanOrEqual(40);
    await press('toggle-mute');
    await becomes(() => player('isMuted'), 'mute').toBe(true);
    await press('toggle-mute');
    await becomes(() => player('isMuted'), 'unmute').toBe(false);

    await press('seek-to', 60);
    await becomes(
      () => player('getCurrentTime'),
      'seek',
    ).toBeGreaterThanOrEqual(60);

    await press('next-video');
    await becomes(songId, 'next').not.toBe(song);
    // Pressed while the next song is still loading, "previous" restarts it instead of going back.
    await becomes(() => player('getPlayerState'), 'next plays').toBe(PLAYING);
    await press('previous-video');
    await becomes(songId, 'previous').toBe(song);

    const before = await queue();
    await press('switch-repeat', 1);
    await becomes(async () => (await queue()).repeat, 'repeat').not.toBe(
      before.repeat,
    );
    await press('shuffle');
    await becomes(async () => (await queue()).order, 'shuffle').not.toBe(
      before.order,
    );
  } finally {
    await app.close();
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
  }
});
