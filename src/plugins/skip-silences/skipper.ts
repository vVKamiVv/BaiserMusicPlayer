const THRESHOLD = -100; // DB (-100 = absolute silence, 0 = loudest)
const SILENT_FOR = 0.1; // In s of the song
const STEP = 0.2; // In s

type Video = Pick<
  HTMLVideoElement,
  | 'currentTime'
  | 'ended'
  | 'muted'
  | 'paused'
  | 'readyState'
  | 'seeking'
  | 'volume'
>;

export const createSkipper = (video: Video, getVolume: () => number) => {
  let silentSince: number | undefined;
  let hasAudioStarted = false;

  return {
    startSong() {
      silentSince = undefined;
      hasAudioStarted = false;
    },
    check(onlySkipBeginning: boolean) {
      // No sound comes out while the player loads or seeks, also in the middle
      // of the music. Taking that for silence skipped whole songs.
      const isAudible =
        !video.paused &&
        !video.seeking &&
        !video.ended &&
        !video.muted &&
        video.volume > 0 &&
        video.readyState >= 3; /* HAVE_FUTURE_DATA */
      if (!isAudible) {
        silentSince = undefined;
        return;
      }

      if (getVolume() > THRESHOLD) {
        silentSince = undefined;
        hasAudioStarted = true;
        return;
      }

      const time = video.currentTime;
      silentSince ??= time;
      if (time - silentSince < SILENT_FOR) return;
      if (onlySkipBeginning && hasAudioStarted) return;

      silentSince = undefined;
      video.currentTime = time + STEP;
    },
  };
};
