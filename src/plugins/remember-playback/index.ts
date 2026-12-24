import { t } from '@/i18n';
import { createPlugin } from '@/utils';

import { keepModes, type Modes } from './modes';

import type { RendererContext } from '@/types/contexts';
import type { MusicPlayer } from '@/types/music-player';
import type { QueueElement } from '@/types/queue';

export type RememberPlaybackPluginConfig = Modes & { enabled: boolean };

const config: RememberPlaybackPluginConfig = {
  enabled: false,
  shuffle: false,
  repeat: 'NONE',
};

export default createPlugin({
  name: () => t('plugins.remember-playback.name'),
  description: () => t('plugins.remember-playback.description'),
  restartNeeded: false,
  addedVersion: '0.1.X',
  config,
  renderer: {
    stopKeeping: undefined as (() => void) | undefined,

    async onPlayerApiReady(
      _: MusicPlayer,
      { getConfig, setConfig }: RendererContext<RememberPlaybackPluginConfig>,
    ) {
      const queue = document.querySelector<QueueElement>('#queue')?.queue;
      if (!queue) return;

      const { shuffle, repeat } = await getConfig();
      this.stopKeeping = keepModes(queue, { shuffle, repeat }, setConfig);
    },

    stop() {
      this.stopKeeping?.();
    },
  },
});
