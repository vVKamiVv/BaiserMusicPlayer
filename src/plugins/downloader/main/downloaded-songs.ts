import { existsSync, readFileSync } from 'node:fs';

import * as z from 'zod';

import { saveFile } from './song-file';

/** Video ids by playlist id */
const DownloadedSongsSchema = z.record(z.string(), z.array(z.string()));

const readSongs = (file: string) => {
  if (!existsSync(file)) return {};

  const text = readFileSync(file, 'utf8');
  try {
    return DownloadedSongsSchema.parse(JSON.parse(text));
  } catch (error: unknown) {
    console.warn('[downloader] starting over, damaged file', file, error);
    return {};
  }
};

/** The songs that were already downloaded from a playlist */
export const getDownloadedSongs = (file: string, playlistId: string) =>
  new Set(readSongs(file)[playlistId]);

/** Notes a song, so that it isn't downloaded from this playlist again */
export const rememberDownloadedSong = (
  file: string,
  playlistId: string,
  videoId: string,
) => {
  const songs = readSongs(file);
  const known = songs[playlistId] ?? [];
  if (known.includes(videoId)) return;

  songs[playlistId] = [...known, videoId];
  saveFile(file, Buffer.from(JSON.stringify(songs)));
};
