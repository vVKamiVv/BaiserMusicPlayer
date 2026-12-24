import * as z from 'zod';

export const LyricsLanguageSchema = z.enum([
  'korean',
  'japanese',
  'chinese',
  'romanized',
]);
export type LyricsLanguage = z.infer<typeof LyricsLanguageSchema>;
export const lyricsLanguages = LyricsLanguageSchema.options;

const HANGUL = /[ᄀ-ᇿ㄰-㆏가-힯]/g;
const KANA = /[぀-ヿㇰ-ㇿｦ-ﾟ]/g;
const HAN = /[㐀-䶿一-鿿豈-﫿]/g;
const LATIN = /[a-zÀ-ɏ]/gi;

const count = (text: string, regex: RegExp) => text.match(regex)?.length ?? 0;

/**
 * Guesses the language of lyrics from the scripts they are written in.
 * Lyrics with (almost) no CJK characters count as romanized, which for a
 * western song simply means latin script.
 */
export const detectLyricsLanguage = (
  text: string,
): LyricsLanguage | undefined => {
  const hangul = count(text, HANGUL);
  const kana = count(text, KANA);
  const han = count(text, HAN);
  const latin = count(text, LATIN);

  const cjk = hangul + kana + han;
  if (cjk + latin === 0) return undefined;

  // A CJK character carries about as much as 2-3 latin letters, and lyrics in
  // these languages often have whole lines in English.
  if (cjk * 10 < latin) return 'romanized';

  if (hangul >= kana && hangul >= han) return 'korean';
  // Japanese is mostly kanji with some kana, Chinese has no kana at all
  if (kana * 10 >= cjk) return 'japanese';
  return 'chinese';
};

/** Then a line without kana is Japanese too, and not Chinese */
export const areJapanese = (lines: string[]) =>
  detectLyricsLanguage(lines.join('\n')) === 'japanese';

/** A title written in Korean, Japanese or Chinese, so its lyrics should be too */
export const hasNativeTitle = (...titles: (string | undefined)[]) =>
  !titles.some((title) => title && /\benglish ver/i.test(title)) &&
  titles.some((title) => {
    const language = title && detectLyricsLanguage(title);
    return !!language && language !== 'romanized';
  });

// Share of `text`'s letters that also appear in `reference`. Low when the two
// are in different languages/scripts (e.g. Japanese vs Korean lyrics).
// Digits don't count: some plain lyrics still have their timestamps.
const letterCoverage = (text: string, reference: string) => {
  const known = new Set(reference.toLowerCase().match(/\p{L}/gu));
  const letters = text.toLowerCase().match(/\p{L}/gu) ?? [];
  if (!letters.length) return 0;
  return letters.filter((c) => known.has(c)).length / letters.length;
};

// Some LRCLIB entries mix versions of a song across their fields (e.g.
// Japanese plainLyrics with Korean syncedLyrics). Two texts are considered the
// same lyrics when each one's letters mostly appear in the other.
const MIN_LETTER_COVERAGE = 0.8;

export const sameLyrics = (a: string, b: string) =>
  letterCoverage(a, b) >= MIN_LETTER_COVERAGE &&
  letterCoverage(b, a) >= MIN_LETTER_COVERAGE;

const storageKey = (videoId: string) => `ytmd-sl-language-${videoId}`;

const StoredLanguageSchema = z.object({ language: LyricsLanguageSchema });

/** The lyrics language the user picked for this song, if any */
export const getPreferredLanguage = (
  videoId: string | undefined,
): LyricsLanguage | null => {
  if (!videoId) return null;

  try {
    const value = localStorage.getItem(storageKey(videoId));
    if (!value) return null;

    const result = StoredLanguageSchema.safeParse(JSON.parse(value));
    return result.success ? result.data.language : null;
  } catch {
    return null;
  }
};

export const setPreferredLanguage = (
  videoId: string,
  language: LyricsLanguage | null,
) => {
  try {
    if (language) {
      localStorage.setItem(storageKey(videoId), JSON.stringify({ language }));
    } else {
      localStorage.removeItem(storageKey(videoId));
    }
  } catch {
    // Storage unavailable: the choice just won't be remembered
  }
};
