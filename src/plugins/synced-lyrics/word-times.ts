import { parseLyricsFile } from './parsers/lyricsfile';

import type { LineLyrics, TimedWord } from './types';

type Line = Omit<LineLyrics, 'status'>;

const simplify = (text: string) => text.replace(/\s+/g, ' ').trim();
const lettersOf = (text: string) => text.replace(/\s+/g, '');

/**
 * Cuts the line at its words, so that together they are the line again. Empty
 * if they aren't its words, or not all of them have a time.
 */
export const fitWords = (text: string, words: TimedWord[]): TimedWord[] => {
  const sung = words.filter(({ word }) => word.trim());
  if (
    lettersOf(sung.map(({ word }) => word).join('')) !== lettersOf(text) ||
    !sung.every(({ timeInMs }) => Number.isFinite(timeInMs))
  ) {
    return [];
  }

  const starts: number[] = [];
  let end = 0;
  for (const { word } of sung) {
    const start = text.indexOf(word.trim(), end);
    if (start === -1) return [];
    starts.push(start);
    end = start + word.trim().length;
  }

  // No word lights up before the one in front of it
  let latest = -Infinity;
  return sung.map(({ timeInMs }, i) => ({
    timeInMs: (latest = Math.max(latest, timeInMs)),
    word: text.slice(i ? starts[i] : 0, starts[i + 1]),
  }));
};

const parseOrNothing = (lyricsFile: string) => {
  try {
    return parseLyricsFile(lyricsFile);
  } catch (error) {
    console.warn('[synced-lyrics] No word times:', error);
    return [];
  }
};

/** Adds the time of each word to the lines that have them */
export const addWordTimes = <T extends Line>(
  lines: T[],
  lyricsFile?: string | null,
): T[] => {
  const timed = lyricsFile
    ? parseOrNothing(lyricsFile).filter((line) => line.words.length)
    : [];

  return lines.map((line) => {
    if (line.words?.length) {
      return { ...line, words: fitWords(line.text, line.words) };
    }

    // The nearest one, because lines such as those of the chorus are repeated
    const distance = (other: { timeInMs: number }) =>
      Math.abs(other.timeInMs - line.timeInMs);
    const [same] = timed
      .filter((other) => simplify(other.text) === simplify(line.text))
      .sort((a, b) => distance(a) - distance(b));
    if (!same) return line;

    // Both can have a different offset
    const shift = line.timeInMs - same.timeInMs;
    const words = same.words.map(({ text, timeInMs }) => ({
      word: text,
      timeInMs: timeInMs + shift,
    }));
    return { ...line, words: fitWords(line.text, words) };
  });
};
