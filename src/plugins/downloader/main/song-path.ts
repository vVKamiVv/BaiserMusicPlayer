import { join } from 'node:path';

import filenamify from 'filenamify';

const PLACEHOLDER = /\{(artist|album|title|year|track|playlist)\}/gi;

/** What a song has for the placeholders of a pattern */
export type SongValues = Partial<
  Record<
    'artist' | 'album' | 'title' | 'year' | 'track' | 'playlist',
    string | null
  >
>;

const MAX_FOLDER_LENGTH = 80;

// Stands for a placeholder without a value while its separators are removed
const EMPTY = '\uE000';
const SEPARATOR = String.raw`[\s\-–—_.,·|~+&#]`;
const EMPTY_BRACKETS = new RegExp(
  String.raw`[([](?:${SEPARATOR}|${EMPTY})*${EMPTY}(?:${SEPARATOR}|${EMPTY})*[)\]]`,
  'g',
);
const EMPTY_VALUE = new RegExp(`(${SEPARATOR}*)${EMPTY}(${SEPARATOR}*)`);

/** Puts the values in. What a song doesn't have leaves no separators behind. */
export const fillPattern = (pattern: string, values: SongValues) => {
  const valueOf = (name: string) =>
    values[name.toLowerCase() as keyof SongValues]?.trim() ?? '';

  let filled = pattern
    .replace(PLACEHOLDER, (placeholder, name: string) =>
      valueOf(name) ? placeholder : EMPTY,
    )
    .replace(EMPTY_BRACKETS, EMPTY);

  while (filled.includes(EMPTY)) {
    filled = filled.replace(
      EMPTY_VALUE,
      (match, before: string, after: string, start: number) => {
        const isFirst = /^$|[([]$/.test(filled.slice(0, start));
        const isLast = /^$|^[)\]]/.test(filled.slice(start + match.length));
        if (isFirst || isLast) return '';
        return after.length > before.length ? after : before;
      },
    );
  }

  return filled.replace(PLACEHOLDER, (_, name: string) => valueOf(name)).trim();
};

/**
 * The folder for a song below the download folder. The pattern is split first,
 * so that neither a "/" nor ".." in a title can lead to another folder.
 */
export const songFolder = (
  downloadFolder: string,
  pattern: string,
  values: SongValues,
) =>
  join(
    downloadFolder,
    ...pattern
      .split(/[\\/]+/)
      .map((part) => fillPattern(part, values))
      .filter(Boolean)
      .map((name) =>
        filenamify(Array.from(name).slice(0, MAX_FOLDER_LENGTH).join(''), {
          replacement: '_',
          maxLength: 255,
        }),
      ),
  );
