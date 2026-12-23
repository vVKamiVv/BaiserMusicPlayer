import { t } from '@/i18n';
import { getLikeStatus, nextTrack } from '@/providers/player-ui';
import { LikeType } from '@/types/datahost-get-state';
import { createPlugin } from '@/utils';

import { createSkipper } from './skipper';

import type { MusicPlayer } from '@/types/music-player';

const CHECK_MS = 1000;

export default createPlugin<
  unknown,
  unknown,
  {
    timer?: ReturnType<typeof setInterval>;
    onPlayerApiReady(api: MusicPlayer): void;
    stop(): void;
  }
>({
  name: () => t('plugins.skip-disliked-songs.name'),
  description: () => t('plugins.skip-disliked-songs.description'),
  restartNeeded: false,
  renderer: {
    // Checking each second works the same on both player designs, which tell
    // about a dislike in different ways.
    onPlayerApiReady(api: MusicPlayer) {
      const check = createSkipper(() => nextTrack());
      clearInterval(this.timer);
      this.timer = setInterval(() => {
        const isDisliked = getLikeStatus() === LikeType.Dislike;
        check(isDisliked ? api.getVideoData()?.video_id : undefined);
      }, CHECK_MS);
    },
    stop() {
      clearInterval(this.timer);
    },
  },
});
