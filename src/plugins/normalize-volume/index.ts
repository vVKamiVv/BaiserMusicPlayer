import { t } from '@/i18n';
import { getSongAudio } from '@/providers/song-audio';
import { createPlugin } from '@/utils';

import { normalizeVolume } from './normalize';

import type { MusicPlayer } from '@/types/music-player';

export default createPlugin({
  name: () => t('plugins.normalize-volume.name'),
  description: () => t('plugins.normalize-volume.description'),
  restartNeeded: false,
  addedVersion: '0.1.X',
  config: { enabled: false },
  renderer: {
    stopNormalizing: undefined as (() => void) | undefined,

    onPlayerApiReady(api: MusicPlayer) {
      const songAudio = getSongAudio();
      if (songAudio) this.stopNormalizing = normalizeVolume(api, songAudio);
    },

    stop() {
      this.stopNormalizing?.();
      this.stopNormalizing = undefined;
    },
  },
});
