import { isAdPlaying } from '@/providers/player-ui';
import { createRenderer } from '@/utils';

import type { MusicPlayer } from '@/types/music-player';

export const renderer = createRenderer({
  listeners: undefined as AbortController | undefined,

  onPlayerApiReady(api: MusicPlayer, { ipc }) {
    const video = document.querySelector('video');
    if (!video) return;

    let lastSecond: number | undefined;
    const report = ({ type }: Event) => {
      const second = Math.floor(video.currentTime);
      if (type === 'timeupdate') {
        // A jump to another place gives one too, even in a paused song
        if (video.paused || video.seeking || second === lastSecond) return;
      }
      if (isAdPlaying()) return;
      lastSecond = second;
      ipc.send(
        'listening-stats:heard',
        api.getVideoData().video_id,
        video.currentTime,
      );
    };

    this.listeners = new AbortController();
    const { signal } = this.listeners;
    video.addEventListener('timeupdate', report, { signal });
    // After a pause, so that the pause itself isn't counted
    video.addEventListener('playing', report, { signal });

    ipc.on('listening-stats:play', (videoId: string) => {
      // How YouTube Music's own links ask for a song
      document.dispatchEvent(
        new CustomEvent('yt-navigate', {
          detail: { endpoint: { watchEndpoint: { videoId } } },
        }),
      );
    });
  },

  stop() {
    this.listeners?.abort();
  },
});
