import { app } from 'electron';

import { registerCallback, SongInfoEvent } from '@/providers/song-info';
import { createBackend } from '@/utils';

import { TIME_UPDATE_DEBOUNCE_MS } from './constants';
import { DiscordService } from './discord-service';
import { refreshMenu } from './menu';

import type { DiscordPluginConfig } from './index';

export let discordService = null as DiscordService | null;

const cleanups: (() => void)[] = [];

export const backend = createBackend<
  {
    config?: DiscordPluginConfig;
    lastTimeUpdateSent: number;
  },
  DiscordPluginConfig
>({
  lastTimeUpdateSent: 0,

  async start(ctx) {
    // Get initial configuration from the context
    const config = await ctx.getConfig();
    if (!config.enabled) return; // Switched off again already

    discordService = new DiscordService(ctx.window, config);
    discordService.registerRefreshCallback(() => refreshMenu());

    const connect = () => discordService?.connect(!config.autoReconnect);
    const { webContents } = ctx.window;
    // 'ready-to-show' doesn't fire again, nor in a window that is already shown
    if (webContents.getURL()) {
      connect();
    } else {
      webContents.once('dom-ready', connect);
      cleanups.push(() => webContents.off('dom-ready', connect));
    }

    cleanups.push(
      registerCallback((songInfo, event) => {
        if (!discordService?.isConnected()) return;

        if (event !== SongInfoEvent.TimeChanged) {
          discordService?.updateActivity(songInfo);
          this.lastTimeUpdateSent = Date.now();
        } else {
          const now = Date.now();
          if (now - this.lastTimeUpdateSent > TIME_UPDATE_DEBOUNCE_MS) {
            discordService?.updateActivity(songInfo);
            this.lastTimeUpdateSent = now; // Record the time of this debounced update
          }
        }
      }),
    );

    const setupTimeChanged = () =>
      ctx.ipc.send('peard:setup-time-changed-listener');
    setupTimeChanged(); // Switched on while the player runs
    ctx.ipc.on('peard:player-api-loaded', setupTimeChanged);

    const onQuit = () => discordService?.cleanup();
    app.on('before-quit', onQuit);
    cleanups.push(() => app.off('before-quit', onQuit));
  },

  stop() {
    for (const cleanup of cleanups.splice(0)) cleanup();
    discordService?.cleanup();
  },

  onConfigChange(newConfig) {
    discordService?.onConfigChange(newConfig);

    const currentlyConnected = discordService?.isConnected() ?? false;
    if (newConfig.enabled && !currentlyConnected) {
      discordService?.connect(!newConfig.autoReconnect);
    } else if (!newConfig.enabled && currentlyConnected) {
      discordService?.disconnect();
    }
  },
});
