import { jaroWinkler } from '@skyra/jaro-winkler';

import { getLyricsChoice } from '../lyrics-choice';
import {
  detectLyricsLanguage,
  getPreferredLanguage,
  hasNativeTitle,
  type LyricsLanguage,
  sameLyrics,
} from '../lyrics-language';
import {
  alteredWord,
  findOriginals,
  isAltered,
  isSlower,
} from '../original-song';
import { LRC } from '../parsers/lrc';
import {
  isTimedForVersion,
  retimeLines,
  SAME_TIMING,
  type Timing,
  timingFromLength,
} from '../timing';
import { fetchVideoDetails } from '../video-details';
import { addWordTimes } from '../word-times';

import type {
  LineLyrics,
  LyricProvider,
  LyricResult,
  SearchSongInfo,
} from '../types';

// How far (in seconds) a result's duration may be from the song's
const MAX_DURATION_DIFF = 15;
// Minimum artist similarity for a result to be considered
const MIN_ARTIST_RATIO = 0.9;
// Minimum title similarity for a result to count as the same title
const MIN_TITLE_RATIO = 0.85;
// Minimum album similarity for a result to count as a similar album
const MIN_ALBUM_RATIO = 0.9;
// Seconds of duration difference an album match is worth when ranking, so the
// release that was played wins over e.g. a Japanese edition or a live album,
// unless its duration is clearly further off.
const EXACT_ALBUM_BONUS = 5;
const SIMILAR_ALBUM_BONUS = 2;
// Seconds of duration difference it's worth for a result's lyrics to agree
// with all the other results. Breaks near-ties in favour of the lyrics most
// entries have (e.g. the Korean ones over a single Japanese upload).
const CONSENSUS_BONUS = 2;
// How much of each result's lyrics is compared for the consensus
const CONSENSUS_SAMPLE_LENGTH = 400;
// How far (in seconds) the length of lyrics made for a nightcore or slowed
// version may be from the song's; there are many versions of the same song
const MAX_VERSION_DURATION_DIFF = 2;
// How many guesses at the original song are looked up
const MAX_ORIGINALS = 4;

// Words that mark a different version of a song. A result whose title has one
// of these, while the song's title doesn't, is most likely the wrong track.
const VERSION_MARKERS = [
  'instrumental',
  'karaoke',
  'remix',
  'acoustic',
  'live',
  'cover',
  'sped up',
  'slowed',
  'nightcore',
  'reverb',
  'demo',
  'a cappella',
  'acapella',
  'vip',
];

export type LRCLIBItem = LRCLIBSearchResponse[number];

interface Candidate {
  item: LRCLIBItem;
  lines?: Omit<LineLyrics, 'status'>[];
  plain?: string;
  /** Start of the lyrics that would be shown, to compare results */
  sample: string;
  /** Detected language of the lyrics that would be shown */
  language?: LyricsLanguage;
  durationDiff: number;
  albumBonus: number;
  /** All lyric fields of the entry are the same lyrics */
  consistent: boolean;
  titleMatches: boolean;
  versionMismatch: boolean;
}

const splitArtists = (artists: string) =>
  artists
    .split(/[&,]|\s+(?:feat\.?|ft\.?|featuring|x|with)\s+/gi)
    .map((i) => i.trim().toLowerCase())
    .filter(Boolean);

const normalizeTitle = (title: string) =>
  title
    .toLowerCase()
    // Drop "(feat. X)", "[feat. X]" and "- feat. X" parts
    .replace(/[([]\s*(?:feat|ft|featuring|with)\b[^)\]]*[)\]]/g, '')
    .replace(/\s+-?\s*(?:feat|ft|featuring)\b.*$/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const versionMarkersOf = (title: string) => {
  const normalized = ` ${title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
  return VERSION_MARKERS.filter((marker) => normalized.includes(` ${marker} `));
};

/**
 * Timed lines of an entry, and whether its synced and plain lyrics agree.
 */
const parseTimedLines = (item: LRCLIBItem) => {
  let lines: ReturnType<typeof LRC.parse>['lines'] | undefined;
  try {
    lines = item.syncedLyrics ? LRC.parse(item.syncedLyrics).lines : undefined;
  } catch {
    // Treat unparsable synced lyrics as missing.
  }
  // Timed lyrics with no text at all are missing (so plain lyrics are used);
  // blank lines among real ones are kept as instrumental breaks
  if (!lines?.some((l) => l.text.trim())) lines = undefined;

  const lrcText = lines?.map((l) => l.text).join('\n') ?? '';
  const plainText = item.plainLyrics ?? '';
  const consistent =
    !lrcText.trim() || !plainText.trim() || sameLyrics(lrcText, plainText);

  return { lines, consistent };
};

const languagesOf = (candidates: Pick<Candidate, 'language'>[]) => [
  ...new Set(
    candidates.map((c) => c.language).filter((l): l is LyricsLanguage => !!l),
  ),
];

/** The length most of the results have, give or take a little */
const typicalDuration = (items: LRCLIBItem[]) => {
  const near = ({ duration }: LRCLIBItem) =>
    items.filter((item) => Math.abs(item.duration - duration) <= 2).length;
  return [...items].sort((a, b) => near(b) - near(a))[0]?.duration;
};

const sharesLines = (lines: { text: string }[], original: string) => {
  const simplify = (text: string) =>
    text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  const known = new Set(original.split('\n').map(simplify));
  const texts = lines.map((line) => simplify(line.text)).filter(Boolean);
  return texts.filter((text) => known.has(text)).length >= texts.length / 2;
};

export class LRCLib implements LyricProvider {
  name = 'LRCLib';
  baseUrl = 'https://lrclib.net';

  /** The downloader uses this in the main process, with its own `request` */
  constructor(
    private readonly showInexact: () => boolean,
    private readonly request: typeof fetch = (input, init) =>
      fetch(input, init),
  ) {}

  private async fetchResults(
    params: Record<string, string>,
  ): Promise<LRCLIBSearchResponse> {
    const query = new URLSearchParams(params);
    const response = await this.request(
      `${this.baseUrl}/api/search?${query.toString()}`,
    );

    if (!response.ok) {
      throw new Error(`bad HTTPStatus(${response.status})`);
    }

    const data = (await response.json()) as LRCLIBSearchResponse;
    if (!data || !Array.isArray(data)) {
      throw new Error(`Expected an array, instead got ${typeof data}`);
    }

    return data;
  }

  private artistRatio(
    artist: string,
    tags: string[] | undefined,
    itemArtistName: string,
  ) {
    const artists = splitArtists(artist);
    const itemArtists = splitArtists(itemArtistName);

    let ratio = 0;
    for (const a of artists) {
      for (const b of itemArtists) {
        ratio = Math.max(ratio, jaroWinkler(a, b), jaroWinkler(b, a));
      }
    }

    // If direct artist match is below threshold and we have tags, try matching with tags
    if (ratio <= MIN_ARTIST_RATIO && tags && tags.length > 0) {
      const filteredTags = tags
        .map((tag) => tag.toLowerCase())
        .filter((tag) => tag !== artist.toLowerCase());

      for (const tag of filteredTags) {
        for (const b of itemArtists) {
          ratio = Math.max(ratio, jaroWinkler(tag, b), jaroWinkler(b, tag));
        }
      }
    }

    return ratio;
  }

  private toCandidates(
    data: LRCLIBSearchResponse,
    {
      title,
      alternativeTitle,
      artist,
      album,
      songDuration,
      tags,
    }: SearchSongInfo,
  ): Candidate[] {
    const songAlbum = album ? normalizeTitle(album) : '';
    const titles = [title, alternativeTitle]
      .filter((t): t is string => !!t)
      .map(normalizeTitle);
    const songMarkers = new Set(
      [title, alternativeTitle]
        .filter((t): t is string => !!t)
        .flatMap(versionMarkersOf),
    );

    const candidates: Candidate[] = [];
    for (const item of data) {
      if (item.instrumental) continue;

      const durationDiff = Math.abs(item.duration - songDuration);
      if (durationDiff > MAX_DURATION_DIFF) continue;

      if (this.artistRatio(artist, tags, item.artistName) <= MIN_ARTIST_RATIO) {
        continue;
      }

      const { lines, consistent } = parseTimedLines(item);
      const plain = item.plainLyrics?.trim() ? item.plainLyrics : undefined;
      if (!lines && !plain) continue;

      const itemTitle = normalizeTitle(item.trackName);
      const titleMatches = titles.some(
        (t) => jaroWinkler(t, itemTitle) >= MIN_TITLE_RATIO,
      );
      const versionMismatch = versionMarkersOf(item.trackName).some(
        (marker) => !songMarkers.has(marker),
      );

      let albumBonus = 0;
      if (songAlbum && item.albumName) {
        const itemAlbum = normalizeTitle(item.albumName);
        if (itemAlbum === songAlbum) albumBonus = EXACT_ALBUM_BONUS;
        else if (jaroWinkler(songAlbum, itemAlbum) >= MIN_ALBUM_RATIO) {
          albumBonus = SIMILAR_ALBUM_BONUS;
        }
      }

      const shownText = lines?.map((l) => l.text).join('\n') ?? plain ?? '';

      candidates.push({
        item,
        lines,
        plain,
        sample: shownText.slice(0, CONSENSUS_SAMPLE_LENGTH),
        language: detectLyricsLanguage(shownText),
        durationDiff,
        albumBonus,
        consistent,
        titleMatches,
        versionMismatch,
      });
    }

    return candidates;
  }

  /**
   * Best first: the language the user picked for this song, then same
   * version of the song, then the original over a translation or romanization
   * (when the title is in its own script), then synced lyrics over plain ones,
   * then entries whose lyric fields agree (mixed-up entries are often the
   * wrong language), then matching title, then closest duration (with a head
   * start for results from the same album, or agreeing with most others).
   */
  private rank(
    candidates: Candidate[],
    preferred: LyricsLanguage | null,
    nativeTitle: boolean,
  ) {
    const consensus = new Map<Candidate, number>();
    for (const c of candidates) {
      const others = candidates.filter((o) => o !== c && o.sample);
      const agreeing = others.filter((o) => sameLyrics(c.sample, o.sample));
      consensus.set(
        c,
        others.length ? (agreeing.length / others.length) * CONSENSUS_BONUS : 0,
      );
    }

    const score = (c: Candidate) =>
      c.durationDiff - c.albumBonus - (consensus.get(c) ?? 0);

    return candidates.sort(
      (a, b) =>
        Number(b.language === preferred) - Number(a.language === preferred) ||
        Number(a.versionMismatch) - Number(b.versionMismatch) ||
        (nativeTitle
          ? Number(a.language === 'romanized') -
            Number(b.language === 'romanized')
          : 0) ||
        Number(!!b.lines) - Number(!!a.lines) ||
        Number(b.consistent) - Number(a.consistent) ||
        Number(b.titleMatches) - Number(a.titleMatches) ||
        score(a) - score(b),
    );
  }

  /**
   * Everything found for a text the user typed. Of the same lyrics only one
   * entry is left, the one with `shownId` if it is among them.
   */
  async searchText(text: string, shownId?: number): Promise<LRCLIBItem[]> {
    const items = new Map<string, LRCLIBItem>();
    for (const item of await this.fetchResults({ q: text })) {
      if (!item.syncedLyrics && !item.plainLyrics) continue;

      const key = [
        item.trackName.toLowerCase(),
        item.artistName.toLowerCase(),
        Math.round(item.duration),
        !!item.syncedLyrics,
      ].join('\n');
      if (!items.has(key) || item.id === shownId) items.set(key, item);
    }
    return [...items.values()];
  }

  private toResult(
    {
      item,
      lines,
      plain,
      language,
    }: Pick<Candidate, 'item' | 'lines' | 'plain' | 'language'>,
    // Without one, the lines don't fit the song and are shown as plain text
    timing: Timing | null = SAME_TIMING,
  ): LyricResult {
    return {
      title: item.trackName,
      artists: item.artistName.split(/[&,]/g),
      lines:
        timing && lines
          ? retimeLines(
              addWordTimes(lines, item.lyricsfile),
              SAME_TIMING,
              timing,
            ).map((line) => ({ ...line, status: 'upcoming' as const }))
          : undefined,
      lyrics: plain ?? lines?.map((line) => line.text).join('\n'),
      language,
      entry: { id: item.id, timing: timing ?? SAME_TIMING },
    };
  }

  /** The lyrics the user picked, or null if LRCLIB doesn't have them any more */
  private async fetchChoice(
    songInfo: SearchSongInfo,
  ): Promise<LyricResult | null> {
    const choice = getLyricsChoice(songInfo.videoId);
    if (!choice) return null;

    const response = await this.request(`${this.baseUrl}/api/get/${choice.id}`);
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`bad HTTPStatus(${response.status})`);

    const item = (await response.json()) as LRCLIBItem;
    const { lines } = parseTimedLines(item);
    const plain = item.plainLyrics?.trim() || undefined;
    const language = detectLyricsLanguage(
      lines?.map((line) => line.text).join('\n') ?? plain ?? '',
    );
    return {
      ...this.toResult(
        { item, lines, plain, language },
        choice.timing ??
          this.guessTiming(songInfo, item.duration) ??
          SAME_TIMING,
      ),
      languages: languagesOf([{ language }]),
      chosen: true,
    };
  }

  private guessTiming(
    { title, alternativeTitle, songDuration }: SearchSongInfo,
    originalDuration: number,
  ) {
    const word = alteredWord(alternativeTitle, title);
    if (!word) return SAME_TIMING;
    return timingFromLength(songDuration, originalDuration, isSlower(word));
  }

  async search(songInfo: SearchSongInfo): Promise<LyricResult | null> {
    const choice = await this.fetchChoice(songInfo);
    if (choice) return choice;

    const { title, alternativeTitle } = songInfo;
    const inexact = this.showInexact();
    if (!inexact || !isAltered(alternativeTitle, title)) {
      return this.searchSong(songInfo, inexact);
    }

    const found = await this.searchSong(songInfo, false);
    if (found?.lines && isAltered(found.title)) return found;

    const original = await this.searchOriginal(songInfo).catch(
      (error: Error) => {
        // A failing second search shouldn't throw away what was found
        if (!found) throw error;
        console.warn('[synced-lyrics] No original song:', error);
        return null;
      },
    );
    return original ?? found ?? this.searchSong(songInfo, true);
  }

  /**
   * Lyrics for a nightcore, sped up or slowed song: made for that version if
   * there are any, otherwise the original's, stretched to its length.
   */
  private async searchOriginal(
    songInfo: SearchSongInfo,
  ): Promise<LyricResult | null> {
    const { title, alternativeTitle, artist, songDuration, tags, videoId } =
      songInfo;
    const word = alteredWord(alternativeTitle, title)!;
    const videoTitle = isAltered(alternativeTitle) ? alternativeTitle! : title;

    const details = await fetchVideoDetails(videoId).catch((error: Error) => {
      console.warn('[synced-lyrics] No video description:', error);
      return { credits: [], description: '' };
    });
    const originals = findOriginals(videoTitle, artist, details);

    for (const original of originals.slice(0, MAX_ORIGINALS)) {
      const [data, versions] = await Promise.all([
        this.fetchResults(
          original.artist
            ? { track_name: original.title, artist_name: original.artist }
            : { q: original.title },
        ),
        this.fetchResults({ q: `${original.title} ${word}` }).catch(() => []),
      ]);

      const info: SearchSongInfo = {
        ...original,
        videoId,
        // Without an artist, the video's tags have to name them
        tags: original.artist ? undefined : tags,
        songDuration,
      };
      const wanted = normalizeTitle(original.title);
      const markers = versionMarkersOf(original.title);
      const matching = data.filter(
        (item) =>
          jaroWinkler(wanted, normalizeTitle(item.trackName)) >=
            MIN_TITLE_RATIO &&
          versionMarkersOf(item.trackName).every((m) => markers.includes(m)) &&
          this.artistRatio(info.artist, info.tags, item.artistName) >
            MIN_ARTIST_RATIO,
      );
      const candidates = this.rank(
        this.toCandidates(matching, {
          ...info,
          songDuration: typicalDuration(matching),
        }),
        getPreferredLanguage(videoId),
        hasNativeTitle(original.title, title, alternativeTitle),
      );
      const best = candidates.at(0);
      if (!best) continue;
      const languages = languagesOf(candidates);

      const text = best.plain ?? best.lines!.map((l) => l.text).join('\n');
      for (const item of versions) {
        if (
          Math.abs(item.duration - songDuration) > MAX_VERSION_DURATION_DIFF ||
          !isAltered(item.trackName, item.albumName, item.artistName)
        ) {
          continue;
        }

        const { lines } = parseTimedLines(item);
        const original = { lines: best.lines, duration: best.item.duration };
        if (
          lines &&
          isTimedForVersion(lines, songDuration, original) &&
          sharesLines(lines, text)
        ) {
          const { language } = best;
          return { ...this.toResult({ item, lines, language }), languages };
        }
      }

      const timing = this.guessTiming(songInfo, best.item.duration);
      return { ...this.toResult(best, timing), languages };
    }

    return null;
  }

  private async searchSong(
    songInfo: SearchSongInfo,
    inexact: boolean,
  ): Promise<LyricResult | null> {
    const { title, alternativeTitle, artist, album, videoId } = songInfo;
    const preferred = getPreferredLanguage(videoId);
    const nativeTitle = hasNativeTitle(title, alternativeTitle);

    // Searches from most to least specific. Each one only runs while no
    // good result (in the preferred language, if any) has been found yet.
    const searches: Record<string, string>[] = [];
    if (album) {
      searches.push({
        artist_name: artist,
        track_name: title,
        album_name: album,
      });
    }
    searches.push({ artist_name: artist, track_name: title });
    if (inexact) {
      searches.push({ q: alternativeTitle || title });
      if (alternativeTitle) searches.push({ q: title });
    }

    const seen = new Set<number>();
    const candidates: Candidate[] = [];
    for (const params of searches) {
      let data: LRCLIBSearchResponse;
      try {
        data = await this.fetchResults(params);
      } catch (error) {
        // A failing fallback search shouldn't throw away what was found
        if (candidates.length) break;
        throw error;
      }

      const fresh = data.filter((item) => !seen.has(item.id));
      fresh.forEach((item) => seen.add(item.id));
      candidates.push(...this.toCandidates(fresh, songInfo));

      // Stop once a result passes every check, not just any result. Without a
      // preferred language, a romanized match from the album search doesn't
      // stop the track-only one, which may find the lyrics in the song's own
      // script (and so let the user pick between them).
      const isGoodLanguage = (c: Candidate) =>
        preferred
          ? c.language === preferred
          : c.language !== 'romanized' || !(params.album_name || nativeTitle);
      if (
        candidates.some(
          (c) =>
            c.lines &&
            c.consistent &&
            c.titleMatches &&
            !c.versionMismatch &&
            isGoodLanguage(c),
        )
      ) {
        break;
      }
    }

    const best = this.rank(candidates, preferred, nativeTitle)[0];
    if (!best) return null;

    return { ...this.toResult(best), languages: languagesOf(candidates) };
  }
}

type LRCLIBSearchResponse = {
  id: number;
  name: string;
  trackName: string;
  artistName: string;
  albumName: string;
  duration: number;
  instrumental: boolean;
  plainLyrics: string;
  syncedLyrics: string;
  /** YAML with the time of each word */
  lyricsfile?: string | null;
}[];
