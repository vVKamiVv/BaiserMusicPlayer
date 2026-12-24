export type Song = {
  videoId: string;
  title: string;
  artist: string;
  album?: string;
  cover?: string;
};

export type Play = Song & {
  /** When it began, in milliseconds since 1970 */
  start: number;
  /** How long it was really heard */
  seconds: number;
};

/** What is heard at the moment, whether or not it counts yet */
export type Listening = Pick<Play, 'videoId' | 'start' | 'seconds'> & {
  /** Seconds into the song */
  position: number;
  at: number;
};

export const isVideoId = (id: unknown): id is string =>
  typeof id === 'string' && /^[\w-]{11}$/.test(id);

/**
 * To be called about every second while a song is heard, so not while it is
 * paused or an ad runs. Gives back another object when a new play has begun.
 */
export const listen = (
  last: Listening | undefined,
  videoId: string,
  position: number,
  now: number,
  duration = 0,
): Listening => {
  // Crossfade and skipped silence leave out a bit of the end or the start
  const margin = Math.min(15, duration / 2);
  const repeats =
    last && last.position > duration - margin && position < margin;
  if (last?.videoId !== videoId || repeats) {
    return { videoId, start: now, seconds: 0, position, at: now };
  }

  const moved = position - last.position;
  const passed = (now - last.at) / 1000;
  // A longer gap was a pause or an ad. After a jump `moved` says nothing, and
  // after loading `passed` is too long. Half speed is still counted right.
  if (moved > 0 && passed > 0 && passed < 5) {
    last.seconds += Math.min(passed, 2 * moved);
  }
  last.position = position;
  last.at = now;
  return last;
};

/** After 30 seconds, or half of a shorter song */
export const counts = (seconds: number, duration = 0) =>
  seconds >= Math.min(30, duration / 2 || 30);
