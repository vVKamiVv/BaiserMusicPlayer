import { ARTIST_SEPARATOR, FEATURING } from './original-song';
import { lineKey, toServiceCode } from './translation';

export interface GeniusSong {
  id: number;
  path: string;
  title: string;
  artists: string[];
}

// How much of a line has to be the same in Genius' lyrics
const MIN_LINE_SIMILARITY = 0.7;
// With fewer lines found, they are most likely the lyrics of something else
const MIN_MATCHED_LINES = 0.6;

const HEADER = /^\[.+\]$/;

const simplify = (text: string) =>
  text
    .normalize('NFKD')
    // Accents, but not the marks of other scripts
    .replace(/[\u0300-\u036F]/g, '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '');

// Choosing the song

// "Genius English Translations", "Genius Romanizations", ...
const GENIUS_ACCOUNT = /^genius\s+\S/i;
const VERSION =
  /\b(?:ver|remix|cover(?:ed)?|live|acoustic|instrumental|karaoke|parody|demo|edit|mashup|medley|nightcore|sped up|slowed|reverb|translat\w+|romani[sz]\w+|english|japanese|korean|chinese|spanish)\b/g;

const versionsOf = (title: string) => [
  ...new Set(
    title
      .normalize('NFKC')
      .toLowerCase()
      .replace(/\bversion\b/g, 'ver')
      .match(VERSION),
  ),
];

/** "うっせぇわ (Usseewa)" and "Ado - うっせぇわ" have more than one name */
const namesIn = (text: string) =>
  text
    .normalize('NFKC')
    .replace(FEATURING, '')
    .split(/[()[\]{}「」『』【】《》]|\s[-–—~/|]\s/u)
    .map(simplify)
    .filter(Boolean);

const sameName = (a: string, b: string) => {
  const [names, others] = [namesIn(a), namesIn(b)];
  // One of them has to be a main name: "A (Live)" isn't "B (Live)"
  return (
    names.length > 0 &&
    others.length > 0 &&
    (names.includes(others[0]) || others.includes(names[0]))
  );
};

/** Only the song itself: no other version, cover or page with a translation */
export const pickSong = (
  songs: GeniusSong[],
  titles: string[],
  artists: string[],
): GeniusSong | undefined => {
  const versions = new Set(titles.flatMap(versionsOf));
  const names = artists.flatMap((artist) => [
    artist,
    ...artist.split(ARTIST_SEPARATOR),
  ]);

  const matching = songs.filter(
    (song) =>
      !song.artists.some((artist) => GENIUS_ACCOUNT.test(artist)) &&
      versionsOf(song.title).every((version) => versions.has(version)) &&
      titles.some((title) => sameName(title, song.title)) &&
      names.some((name) => song.artists.some((other) => sameName(name, other))),
  );
  return (
    matching.find((song) => versionsOf(song.title).length === versions.size) ??
    matching.at(0)
  );
};

const baseOf = (code: string) => code.toLowerCase().split(/[-_]/)[0];

const chineseScript = (code: string) =>
  /hant|tw|hk/i.test(code) ? 'hant' : /hans|cn/i.test(code) ? 'hans' : '';

export const pickTranslation = <T extends { language: string }>(
  translations: T[],
  language: string,
): T | undefined => {
  const isSame = (code: string) =>
    code.toLowerCase() === language.toLowerCase();
  const bases = [language, toServiceCode(language)].map(baseOf);
  const matching = translations.filter(({ language: code }) => {
    if (!bases.includes(baseOf(code))) return false;
    const scripts = [code, language].map(chineseScript);
    return baseOf(code) !== 'zh' || !scripts[0] || scripts[0] === scripts[1];
  });
  return matching.find((it) => isSame(it.language)) ?? matching.at(0);
};

// Matching the shown lines to those of the original

const pairsOfLetters = (text: string) => {
  const counts = new Map<string, number>();
  for (let i = 0; i < text.length - 1; i++) {
    const pair = text.slice(i, i + 2);
    counts.set(pair, (counts.get(pair) ?? 0) + 1);
  }
  return { text, counts };
};

/** With and without what is in brackets, often sung in the background */
const formsOf = (line: string) =>
  [...new Set([line, line.replace(/[(（][^)）]*[)）]/g, ' ')].map(simplify))]
    .filter(Boolean)
    .map(pairsOfLetters);

type Forms = ReturnType<typeof formsOf>;

const similarity = (a: Forms[number], b: Forms[number]) => {
  if (a.text === b.text) return 1;
  let common = 0;
  for (const [pair, count] of a.counts) {
    common += Math.min(count, b.counts.get(pair) ?? 0);
  }
  return (2 * common) / Math.max(1, a.text.length + b.text.length - 2);
};

/** For each line the one or two lines of the original it is, in order */
const matchLines = (lines: string[], original: string[]): string[][] => {
  const shown = lines.map(formsOf);
  const wanted = original.map((_, at) =>
    [1, 2]
      .filter((count) => at + count <= original.length)
      .map((count) => {
        const texts = original.slice(at, at + count);
        return { texts, forms: formsOf(texts.join(' ')) };
      }),
  );

  // The best result from each pair of lines to the end
  const best = Array.from({ length: lines.length + 1 }, () =>
    Array.from({ length: original.length + 1 }, () => ({
      score: 0,
      texts: [] as string[],
      next: [0, 0],
    })),
  );
  for (let i = lines.length - 1; i >= 0; i--) {
    for (let j = original.length - 1; j >= 0; j--) {
      const cell = best[i][j];
      const consider = (score: number, texts: string[], next: number[]) => {
        if (score > cell.score) Object.assign(cell, { score, texts, next });
      };
      for (const { texts, forms } of wanted[j]) {
        const score = Math.max(
          0,
          ...shown[i].flatMap((a) => forms.map((b) => similarity(a, b))),
        );
        if (score < MIN_LINE_SIMILARITY) continue;
        const next = [i + 1, j + texts.length];
        consider(score + best[next[0]][next[1]].score, texts, next);
      }
      consider(best[i + 1][j].score, [], [i + 1, j]);
      consider(best[i][j + 1].score, [], [i, j + 1]);
    }
  }

  const found = lines.map((): string[] => []);
  let [i, j] = [0, 0];
  while (best[i][j].score > 0) {
    const { texts, next } = best[i][j];
    if (texts.length) found[i] = texts;
    [i, j] = next;
  }
  return found;
};

// Matching the original's lines to those of the translation

interface Part {
  /** "chorus" for [Chorus: Name] */
  label: string;
  lines: string[];
}

const toParts = (text: string): Part[] => {
  const lines = text.split('\n').map(lineKey);
  const hasHeaders = lines.some((line) => HEADER.test(line));

  const parts: Part[] = [{ label: '', lines: [] }];
  for (const line of lines) {
    if (HEADER.test(line)) {
      parts.push({ label: simplify(line.split(/[:：]/)[0]), lines: [] });
    } else if (line) {
      parts.at(-1)!.lines.push(line);
    } else if (!hasHeaders) {
      parts.push({ label: '', lines: [] });
    }
  }
  return parts.filter((part) => part.lines.length);
};

const linesOf = (parts: Part[]) => parts.flatMap((part) => part.lines);

type LinePair = [original: string, translated: string];

/**
 * One to one where the number of lines is the same: between the start, the end
 * and the lines that are left as they were, such as English ones
 */
const pairLines = (original: string[], translated: string[]): LinePair[] => {
  const [from, to] = [original.map(simplify), translated.map(simplify)];
  const isOnce = (keys: string[], key: string) =>
    keys.includes(key) && keys.indexOf(key) === keys.lastIndexOf(key);
  const same = from.flatMap((key, i) =>
    key && isOnce(from, key) && isOnce(to, key) ? [[i, to.indexOf(key)]] : [],
  );
  if (same.some(([, at], i) => i > 0 && at < same[i - 1][1])) return [];

  const pairs: LinePair[] = [];
  let [i, j] = [0, 0];
  for (const [endI, endJ] of [...same, [original.length, translated.length]]) {
    if (endI - i === endJ - j) {
      for (let k = 0; k < endI - i; k++) {
        pairs.push([original[i + k], translated[j + k]]);
      }
    }
    if (endI < original.length) pairs.push([original[endI], translated[endJ]]);
    [i, j] = [endI + 1, endJ + 1];
  }
  return pairs;
};

/** The pairs that every best way to match two lists in order has in common */
const certainPairs = (scores: number[][]): [number, number][] => {
  const [rows, columns] = [scores.length, scores[0].length];
  const table = () =>
    Array.from({ length: rows + 1 }, () => Array<number>(columns + 1).fill(0));

  const before = table();
  for (let i = 1; i <= rows; i++) {
    for (let j = 1; j <= columns; j++) {
      before[i][j] = Math.max(
        before[i - 1][j],
        before[i][j - 1],
        before[i - 1][j - 1] + scores[i - 1][j - 1],
      );
    }
  }
  const after = table();
  for (let i = rows - 1; i >= 0; i--) {
    for (let j = columns - 1; j >= 0; j--) {
      after[i][j] = Math.max(
        after[i + 1][j],
        after[i][j + 1],
        after[i + 1][j + 1] + scores[i][j],
      );
    }
  }

  const possible = scores.flatMap((row, i) =>
    row.flatMap((score, j): [number, number][] =>
      score > 0 &&
      before[i][j] + score + after[i + 1][j + 1] === before[rows][columns]
        ? [[i, j]]
        : [],
    ),
  );
  return possible.filter(([i, j]) =>
    possible.every(
      ([a, b]) => (a === i && b === j) || (a < i && b < j) || (a > i && b > j),
    ),
  );
};

const pairSongs = (original: Part[], translation: Part[]): LinePair[] => {
  const labels = [original, translation].map(
    (parts) => new Set(parts.map((part) => part.label)),
  );
  // Labels can be translated too, so they only differ if they are comparable
  const differ = (a: Part, b: Part) =>
    !!a.label &&
    !!b.label &&
    a.label !== b.label &&
    (labels[1].has(a.label) || labels[0].has(b.label));

  /** The same lines, only that one of them has fewer headers */
  const haveSameLines = (a: Part[], b: Part[]) => {
    const [startsA, startsB] = [a, b].map((parts) => {
      let line = 0;
      return new Map(
        parts.map((part) => {
          const start = line;
          line += part.lines.length;
          return [start, part];
        }),
      );
    });
    const shared = [...startsA].filter(([start]) => startsB.has(start));
    return (
      linesOf(a).length === linesOf(b).length &&
      shared.length === Math.min(a.length, b.length) &&
      !shared.some(([start, part]) => differ(part, startsB.get(start)!))
    );
  };

  const pairParts = (a: Part[], b: Part[]): LinePair[] => {
    if (!a.length || !b.length) return [];
    if (haveSameLines(a, b)) return pairLines(linesOf(a), linesOf(b));

    const certain = certainPairs(
      a.map((one) =>
        b.map((other) => {
          if (differ(one, other)) return 0;
          return (
            (one.label && one.label === other.label ? 2 : 0) +
            (one.lines.length === other.lines.length ? 1 : 0)
          );
        }),
      ),
    );
    if (!certain.length) {
      return a.length === 1 && b.length === 1 && !differ(a[0], b[0])
        ? pairLines(a[0].lines, b[0].lines)
        : [];
    }

    const pairs: LinePair[] = [];
    let [i, j] = [0, 0];
    for (const [endI, endJ] of certain) {
      pairs.push(
        ...pairParts(a.slice(i, endI), b.slice(j, endJ)),
        ...pairLines(a[endI].lines, b[endJ].lines),
      );
      [i, j] = [endI + 1, endJ + 1];
    }
    return [...pairs, ...pairParts(a.slice(i), b.slice(j))];
  };

  return pairParts(original, translation);
};

/**
 * The translation of each shown line that surely has one. Lines that the
 * translation leaves as they are aren't in it.
 */
export const matchTranslation = (
  lines: string[],
  original: string,
  translation: string,
): Map<string, string> => {
  const parts = toParts(original);
  const sung = lines.filter((line) => simplify(line));
  const wanted = linesOf(parts);
  const matches = matchLines(sung, wanted);
  const matched = matches.filter((texts) => texts.length).length;
  // Some lyrics already have a translation between the lines
  const expected = Math.min(sung.length, wanted.length) * MIN_MATCHED_LINES;
  if (!matched || matched < expected) return new Map();

  // A chorus that isn't certain the second time is the same as before
  const translated = new Map<string, string>();
  for (const [line, text] of pairSongs(parts, toParts(translation))) {
    if (!translated.has(simplify(line))) translated.set(simplify(line), text);
  }

  const found = new Map<string, string>();
  sung.forEach((line, i) => {
    const texts = matches[i].map((text) => translated.get(simplify(text)));
    const result = texts.join(' ');
    if (
      texts.length &&
      texts.every(Boolean) &&
      simplify(result) !== simplify(line)
    ) {
      found.set(line, result);
    }
  });
  return found;
};
