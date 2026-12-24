import {
  existsSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join, parse } from 'node:path';

import filenamify from 'filenamify';

const MAX_NAME_LENGTH = 255;
const TEMPORARY_ENDING = '.part';

/** Address of a song. It is saved in the tags, to know the song of a file */
export const songUrl = (videoId: string) =>
  `https://music.\u0079\u006f\u0075\u0074\u0075\u0062\u0065.com/watch?v=${videoId}`;

/**
 * Finds the file a song belongs in, and whether the song is already there.
 * When another song has the name, the video id is added to it.
 */
export const findSongFile = (
  dir: string,
  songName: string,
  extension: string,
  videoId: string,
  skipExisting: boolean,
) => {
  const idSuffix = ` [${videoId}]`;
  const { base, name, ext } = parse(
    filenamify(`${songName}.${extension}`, {
      replacement: '_',
      maxLength: MAX_NAME_LENGTH - idSuffix.length - TEMPORARY_ENDING.length,
    }),
  );
  const plainPath = join(dir, base);
  const pathWithId = join(dir, `${name}${idSuffix}${ext}`);

  if (existsSync(pathWithId)) return { path: pathWithId, exists: true };
  if (!existsSync(plainPath)) return { path: plainPath, exists: false };

  let content: Buffer | undefined;
  try {
    content = readFileSync(plainPath);
  } catch (error: unknown) {
    console.warn('[downloader] could not read', plainPath, error);
  }

  // Files without an address can be any song: good enough to skip, as it always
  // was, but not to overwrite. They are from before it was saved, or of a type
  // without tags such as aac.
  const isSameSong =
    content?.includes(`watch?v=${videoId}`) ||
    (skipExisting && !content?.includes('watch?v='));

  return isSameSong
    ? { path: plainPath, exists: true }
    : { path: pathWithId, exists: false };
};

/** Writes a file completely or not at all, so a full disk leaves no half song */
export const saveFile = (path: string, data: Uint8Array) => {
  const temporaryPath = `${path}${TEMPORARY_ENDING}`;
  try {
    writeFileSync(temporaryPath, data);
    renameSync(temporaryPath, path);
  } catch (error: unknown) {
    rmSync(temporaryPath, { force: true });
    throw error;
  }
};
