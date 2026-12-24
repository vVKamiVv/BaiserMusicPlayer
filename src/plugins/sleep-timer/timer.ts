import type { MusicPlayer } from '@/types/music-player';

/** Minutes, or the end of the song that plays at that time */
export type SleepAfter = number | 'song';

const MINUTE = 60_000;

let sleepAfter: SleepAfter | undefined;
let endsAt = 0;

export const setSleepTimer = (after?: SleepAfter) => {
  sleepAfter = after;
  if (typeof after === 'number') endsAt = Date.now() + after * MINUTE;
};

export const getSleepAfter = () => sleepAfter;

export const getMinutesLeft = () =>
  typeof sleepAfter === 'number'
    ? Math.max(Math.ceil((endsAt - Date.now()) / MINUTE), 0)
    : undefined;

/**
 * Pauses the music when it is time. To be called on every `timeupdate`:
 * `setTimeout` may stand still while the window is minimized.
 */
export const checkSleepTimer = (
  api: Pick<MusicPlayer, 'getCurrentTime' | 'getDuration' | 'pauseVideo'>,
  playbackRate: number,
) => {
  if (sleepAfter === undefined) return;

  if (sleepAfter === 'song') {
    // Shortly before the end, as the player goes on with the next song there.
    // `timeupdate` comes about every quarter of a second.
    const duration = api.getDuration();
    const left = (duration - api.getCurrentTime()) / playbackRate;
    if (!duration || left > 0.6) return;
  } else if (Date.now() < endsAt) {
    return;
  }

  // Much too late means that it ran out while the music was paused, and that
  // the user has just started it again
  const isStale = sleepAfter !== 'song' && Date.now() > endsAt + 10 * MINUTE;
  setSleepTimer(undefined);
  if (!isStale) api.pauseVideo();
};
