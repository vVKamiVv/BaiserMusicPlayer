import * as z from 'zod';

import { getSongInfo } from '@/providers/song-info-front';

import { config } from './renderer';
import { currentLyrics } from './store';

import {
  type GeniusSong,
  matchTranslation,
  pickSong,
  pickTranslation,
} from '../genius-match';
import { cleanTitle } from '../original-song';

const BASE_URL = 'https://genius.com';
const TIMEOUT_MS = 10_000;

const PathSchema = z.string().regex(/^\/[^/\\]/);
const ArtistSchema = z.object({ name: z.string() });

const SearchSchema = z.object({
  response: z.object({
    sections: z.array(
      z.object({
        hits: z.array(
          z.object({
            result: z.object({
              id: z.number(),
              path: PathSchema,
              title: z.string(),
              primary_artist: ArtistSchema,
              primary_artists: z.array(ArtistSchema).nullish(),
            }),
          }),
        ),
      }),
    ),
  }),
});

const SongSchema = z.object({
  response: z.object({
    song: z.object({
      translation_songs: z
        .array(z.object({ language: z.string(), path: PathSchema }))
        .nullish(),
    }),
  }),
});

interface GeniusPages {
  original: string;
  translation: string;
  url: string;
}

export interface GeniusTranslation {
  lines: Map<string, string>;
  url: string;
}

const request = async (path: string) => {
  // It can be switched off between two requests
  if (!config()?.translation) throw new Error('The translation is off');

  const response = await fetch(`${BASE_URL}${path}`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`bad HTTPStatus(${response.status})`);
  return response;
};

const searchSongs = async (query: string): Promise<GeniusSong[]> => {
  const params = new URLSearchParams({ q: query });
  const response = await request(`/api/search/song?${params.toString()}`);
  const { sections } = SearchSchema.parse(await response.json()).response;
  return sections
    .flatMap((section) => section.hits)
    .map(({ result }) => ({
      id: result.id,
      path: result.path,
      title: result.title,
      artists: [result.primary_artist, ...(result.primary_artists ?? [])].map(
        (artist) => artist.name,
      ),
    }));
};

const fetchLyrics = async (path: string) => {
  const html = await (await request(path)).text();
  // Scripts in it don't run, and only its text is used
  const page = new DOMParser().parseFromString(html, 'text/html');
  page
    .querySelectorAll('[data-exclude-from-selection=true]')
    .forEach((element) => element.remove());
  page.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
  return Array.from(
    page.querySelectorAll('[data-lyrics-container=true]'),
    (container) => container.textContent,
  ).join('\n');
};

/** The names YouTube Music has for the song, and those of the shown lyrics */
const shownNames = () => {
  const { title, alternativeTitle, artist } = getSongInfo();
  const lyrics = currentLyrics().data;
  return [
    { title, artists: [artist] },
    { title: alternativeTitle, artists: [artist] },
    { title: lyrics?.title, artists: lyrics?.artists ?? [] },
  ].flatMap(({ title, artists }) => (title ? [{ title, artists }] : []));
};

const fetchPages = async (
  names: ReturnType<typeof shownNames>,
  language: string,
): Promise<GeniusPages | null> => {
  const titles = names.map((name) => name.title);
  const artists = names.flatMap((name) => name.artists).filter(Boolean);
  const queries = new Set(
    names.map(({ title, artists }) =>
      `${cleanTitle(title)} ${artists[0] ?? ''}`.trim(),
    ),
  );

  let song: GeniusSong | undefined;
  for (const query of queries) {
    song = pickSong(await searchSongs(query), titles, artists);
    if (song) break;
  }
  if (!song) return null;

  const response = await request(`/api/songs/${song.id}`);
  const { translation_songs: translations } = SongSchema.parse(
    await response.json(),
  ).response.song;
  const translated = pickTranslation(translations ?? [], language);
  if (!translated) return null;

  const [original, translation] = await Promise.all([
    fetchLyrics(song.path),
    fetchLyrics(translated.path),
  ]);
  return { original, translation, url: `${BASE_URL}${translated.path}` };
};

const cache = new Map<string, Promise<GeniusPages | null>>();

/** What people on Genius made of these lines of the current song */
export const getGeniusTranslation = async (
  language: string,
  lines: string[],
): Promise<GeniusTranslation | undefined> => {
  const key = `${getSongInfo().videoId}\n${language}`;
  let pages = cache.get(key);
  if (!pages) {
    pages = fetchPages(shownNames(), language).catch((error: Error) => {
      // Only one try, unless it was the user who stopped it
      if (config()?.translation) {
        console.warn('[synced-lyrics] No translation from Genius:', error);
      } else {
        cache.delete(key);
      }
      return null;
    });
    cache.set(key, pages);
  }

  const found = await pages;
  if (!found) return undefined;
  const { original, translation, url } = found;
  const matched = matchTranslation(lines, original, translation);
  return matched.size ? { lines: matched, url } : undefined;
};
