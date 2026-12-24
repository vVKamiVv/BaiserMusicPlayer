import type { LineLyrics } from './types';

/** Where the lines of the lyrics are in this video: time * rate + start */
export interface Timing {
  rate: number;
  /** In milliseconds */
  start: number;
}

export const SAME_TIMING: Timing = { rate: 1, start: 0 };

/** A line the user clicked when they heard it, in milliseconds */
export interface HeardLine {
  /** Time of the line in the lyrics */
  time: number;
  /** Where the song was */
  heardAt: number;
}

// Two lines closer together than this say too little about the speed
const MIN_SPREAD = 15_000;

const average = (values: number[]) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

/** The timing that fits the clicked lines best; `rate` is used if unclear */
export const fitTiming = (heard: HeardLine[], rate: number): Timing => {
  const time = average(heard.map((line) => line.time));
  const heardAt = average(heard.map((line) => line.heardAt));

  const times = heard.map((line) => line.time);
  if (Math.max(...times) - Math.min(...times) >= MIN_SPREAD) {
    let both = 0;
    let square = 0;
    for (const line of heard) {
      both += (line.time - time) * (line.heardAt - heardAt);
      square += (line.time - time) ** 2;
    }

    const fitted = both / square;
    if (fitted > 0.5 && fitted < 2) rate = fitted;
  }

  return { rate, start: heardAt - time * rate };
};

export const formatTime = (ms: number) => {
  const total = Math.max(0, Math.round(ms / 10));
  return [Math.floor(total / 6000), Math.floor(total / 100) % 60, total % 100]
    .map((part) => part.toString().padStart(2, '0'))
    .join(':');
};

export const retimeLines = <T extends Omit<LineLyrics, 'status'>>(
  lines: T[],
  from: Timing,
  to: Timing,
): T[] => {
  if (from.rate === to.rate && from.start === to.start) return lines;

  const move = (time: number) =>
    ((time - from.start) / from.rate) * to.rate + to.start;

  return lines.map((line) => {
    const timeInMs = move(line.timeInMs);
    return {
      ...line,
      words: line.words?.map((word) => ({
        ...word,
        timeInMs: move(word.timeInMs),
      })),
      time: formatTime(timeInMs),
      timeInMs,
      duration: (line.duration / from.rate) * to.rate,
    };
  });
};

const lastLineTime = (lines: { text: string; timeInMs: number }[]) =>
  Math.max(
    ...lines.filter((line) => line.text.trim()).map((line) => line.timeInMs),
  );

// How far apart (in milliseconds) two last lines at the same time may be
const SAME_LINE = 2000;
// How far apart (in seconds) the lengths of two versions with the same timing
// may be
const SAME_LENGTH = 5;

/**
 * Whether the lyrics for a faster or slower version are really timed for it.
 * Some have the version's length, but the lines of the original.
 */
export const isTimedForVersion = (
  lines: Omit<LineLyrics, 'status'>[],
  duration: number,
  original: { lines?: Omit<LineLyrics, 'status'>[]; duration: number },
) => {
  const last = lastLineTime(lines);
  if (last >= duration * 1000) return false;
  if (Math.abs(original.duration - duration) <= SAME_LENGTH) return true;
  return (
    !original.lines || Math.abs(last - lastLineTime(original.lines)) > SAME_LINE
  );
};

// Nightcore is about 1.05 to 1.35 times as fast as the original, and slowed
// songs have 0.72 to 0.95 times the speed. Anything else has more to it than
// another speed, such as an intro or a loop.
const MAX_SPEED = 1.4;
const MIN_SPEED = 0.65;

/**
 * The timing of a faster or slower version, going by the length of both
 * songs. Returns null if the lengths can't be explained by the speed alone.
 */
export const timingFromLength = (
  duration: number,
  originalDuration: number,
  slower: boolean,
): Timing | null => {
  const speed = originalDuration / duration;
  const [min, max] = slower ? [MIN_SPEED, 1] : [1, MAX_SPEED];
  return speed >= min && speed <= max ? { rate: 1 / speed, start: 0 } : null;
};
