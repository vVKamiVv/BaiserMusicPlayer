import fs from 'node:fs';
import path from 'node:path';

import * as z from 'zod';

import { isVideoId, type Play } from './play';

const playSchema = z.object({
  videoId: z.string().refine(isVideoId),
  title: z.string(),
  artist: z.string(),
  album: z.string().optional(),
  cover: z.string().startsWith('https://').optional(),
  // A PC without the right time may say 1970, which would be a very long chart
  start: z.number().min(Date.UTC(2020)).max(8.64e15),
  seconds: z.number().nonnegative(),
}) satisfies z.ZodType<Play>;

const isOurs = (name: string) => /^\d{4}\.jsonl$/.test(name);

const listFiles = (folder: string) => {
  try {
    return fs
      .readdirSync(folder)
      .filter(isOurs)
      .map((name) => path.join(folder, name));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
};

/** At once, as BMP may be closing */
export const addPlay = (folder: string, play: Play) => {
  fs.mkdirSync(folder, { recursive: true });
  fs.appendFileSync(
    path.join(folder, `${new Date(play.start).getFullYear()}.jsonl`),
    // The line break comes first, so that a line that was cut off by a crash
    // doesn't break the next one too
    `\n${JSON.stringify(play)}`,
  );
};

const parsePlay = (line: string): Play[] => {
  try {
    const { success, data } = playSchema.safeParse(JSON.parse(line));
    return success ? [data] : [];
  } catch {
    return [];
  }
};

/** Leaves out what can't be read */
export const readPlays = async (folder: string) => {
  const years = await Promise.all(
    listFiles(folder).map(async (file) => {
      try {
        return (await fs.promises.readFile(file, 'utf-8'))
          .split('\n')
          .flatMap(parsePlay);
      } catch (error) {
        console.warn('Could not read the listening stats', file, error);
        return [];
      }
    }),
  );
  return years.flat();
};

export const deletePlays = (folder: string) => {
  for (const file of listFiles(folder)) fs.rmSync(file);
};
