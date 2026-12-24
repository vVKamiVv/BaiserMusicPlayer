import type { MusicPlayer } from '@/types/music-player';

/** What played last. 0 seconds: from its beginning */
export type LastSong = { videoId: string; seconds: number; paused: boolean };

export type Position = Pick<LastSong, 'videoId' | 'seconds'>;

/** Both the page and the saved file can hold anything */
export const isPosition = (value: unknown): value is Position => {
  const { videoId, seconds } = (value ?? {}) as Partial<
    Record<keyof Position, unknown>
  >;
  return (
    typeof videoId === 'string' &&
    /^[\w-]{11}$/.test(videoId) &&
    typeof seconds === 'number' &&
    Number.isFinite(seconds) &&
    seconds >= 0
  );
};

/** So close to its end, a song starts from the beginning */
const END_SECONDS = 10;
const MAX_TRIES = 5;

type Player = Pick<
  MusicPlayer,
  'getCurrentTime' | 'getDuration' | 'getVideoData' | 'pauseVideo' | 'seekTo'
>;

/**
 * Lets the last song go on where it stopped, once no ad is in its way, and
 * then reports every second of what plays.
 */
export const resumeSong = (
  player: Player,
  video: Pick<HTMLVideoElement, 'addEventListener' | 'currentTime' | 'paused'>,
  isAdPlaying: () => boolean,
  last: LastSong | null,
  report: (position: Position, isPaused: boolean) => void,
) => {
  let target = last?.seconds ?? 0;
  let mustPause = last?.paused ?? false;
  let tries = 0;
  let reported = '';

  const update = ({ type }: Event) => {
    const isAd = isAdPlaying();
    const { video_id: videoId, isLive } = player.getVideoData();
    if (!isAd && videoId && videoId !== last?.videoId) {
      target = 0;
      mustPause = false;
    }
    if (mustPause && !video.paused) {
      mustPause = false;
      player.pauseVideo();
    }
    if (isAd || isLive || !videoId) return;

    if (target) {
      const duration = player.getDuration();
      if (!duration) return;
      const isThere = video.currentTime >= target - 2;
      if (!isThere && target <= duration - END_SECONDS && tries < MAX_TRIES) {
        // The player forgets this if it comes too early, so look again later
        tries++;
        player.seekTo(target);
        return;
      }
      target = 0;
    }

    const position = {
      videoId,
      seconds: Math.floor(player.getCurrentTime()),
    };
    const now = `${videoId} ${position.seconds}`;
    if (now === reported && type !== 'pause') return;
    reported = now;
    report(position, type === 'pause');
  };

  for (const type of ['loadedmetadata', 'playing', 'timeupdate', 'pause']) {
    video.addEventListener(type, update);
  }
};
