import { t } from '@/i18n';
import { createAddToToastAction } from '@/plugins/utils/renderer';
import { addSkipRule, type Artist } from '@/providers/skip-songs';
import { createPlugin } from '@/utils';

import { backend } from './backend';
import { onMenu } from './menu';

import type { RendererContext } from '@/types/contexts';
import type { MusicPlayer } from '@/types/music-player';
import type { AppElement } from '@/types/queue';

export type SkipAiMusicPluginConfig = {
  enabled: boolean;
  /** AI score from SubmitHub, 0 to 100 */
  minScore: number;
  allowedArtists: Artist[];
};

const config: SkipAiMusicPluginConfig = {
  enabled: false,
  minScore: 90,
  allowedArtists: [],
};

export default createPlugin({
  name: () => t('plugins.skip-ai-music.name'),
  description: () => t('plugins.skip-ai-music.description'),
  authors: ['stranzero'],
  restartNeeded: false,
  addedVersion: '0.1.X',
  config,
  menu: onMenu,
  backend,
  renderer: {
    removeRule: undefined as (() => void) | undefined,

    onPlayerApiReady(
      api: MusicPlayer,
      { ipc }: RendererContext<SkipAiMusicPluginConfig>,
    ) {
      this.removeRule = addSkipRule(api, async (artists) => {
        const name = (await ipc.invoke(
          'skip-ai-music:find',
          artists.map((artist) => artist.name),
        )) as string | undefined;
        if (!name) return false;

        document
          .querySelector<AppElement>('ytmusic-app')
          ?.handleAddToToastAction?.(
            createAddToToastAction(t('plugins.skip-ai-music.toast', { name })),
          );
        return true;
      });
    },

    stop() {
      this.removeRule?.();
    },
  },
});
