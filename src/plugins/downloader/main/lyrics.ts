import NodeID3 from 'node-id3';

import { LRCLib } from '@/plugins/synced-lyrics/providers/LRCLib';
import { formatTime } from '@/plugins/synced-lyrics/timing';

import type {
  LyricResult,
  SearchSongInfo,
} from '@/plugins/synced-lyrics/types';

/** For one request. The song is saved without lyrics when LRCLIB is too slow */
const TIMEOUT = 20_000;
/** ID3 wants a language, this one stands for an unknown one */
const LANGUAGE = 'XXX';

/** Lyrics from LRCLIB, or null. A song without any is still a good download. */
export const findLyrics = async (
  song: SearchSongInfo,
  fetch: typeof globalThis.fetch,
): Promise<LyricResult | null> => {
  const provider = new LRCLib(
    () => false,
    (input, init) =>
      fetch(input, { ...init, signal: AbortSignal.timeout(TIMEOUT) }),
  );

  try {
    return await provider.search(song);
  } catch (error: unknown) {
    console.warn('[downloader] could not get lyrics', error);
    return null;
  }
};

/** Lyrics as mp3 tags */
export const getLyricsTags = ({
  lyrics,
  lines,
}: LyricResult): NodeID3.Tags => ({
  ...(lyrics && {
    unsynchronisedLyrics: { language: LANGUAGE, text: lyrics },
  }),
  ...(lines && {
    synchronisedLyrics: [
      {
        language: LANGUAGE,
        timeStampFormat: NodeID3.TagConstants.TimeStampFormat.MILLISECONDS,
        contentType: NodeID3.TagConstants.SynchronisedLyrics.ContentType.LYRICS,
        synchronisedText: lines.map(({ text, timeInMs }) => ({
          text,
          timeStamp: Math.max(0, Math.round(timeInMs)),
        })),
      },
    ],
  }),
});

/**
 * Lyrics for ffmpeg. mp4 only keeps the plain ones, webm, opus and flac have
 * room for both, and a format without tags such as aac drops them.
 */
export const getLyricsArgs = ({ lyrics, lines }: LyricResult) => [
  ...(lyrics ? ['-metadata', `lyrics=${lyrics}`] : []),
  ...(lines
    ? [
        '-metadata',
        `syncedlyrics=${lines
          .map(
            ({ text, timeInMs }) =>
              `[${formatTime(timeInMs).replace(/:(?=\d+$)/, '.')}]${text}`,
          )
          .join('\n')}`,
      ]
    : []),
];
