import { normalizeArtist } from '@/providers/skip-songs';

export type Request = (
  path: string,
  body: Record<string, unknown>,
) => Promise<unknown>;

export interface Song {
  videoId?: string;
  title: string;
  artists: string;
  seconds?: number;
  /** Such as MUSIC_VIDEO_TYPE_ATV, which is a song */
  type?: string;
  playable: boolean;
}

/** One place in a playlist. The same video can have several */
export interface Entry extends Song {
  setVideoId: string;
  /** Counted from 1 */
  position: number;
}

export interface Duplicate {
  entry: Entry;
  /** The one that stays */
  first: Entry;
  sameVideo: boolean;
}

export interface Swap {
  /** The video in the playlist */
  entry: Entry;
  song: Song & { videoId: string };
}

type Step = 'add' | 'move' | 'remove';

export interface Outcome {
  done: number;
  /** Where the first error stopped it */
  failed?: { step: Step; entry: Entry };
}

interface Text {
  simpleText?: string;
  runs?: { text: string }[];
}

interface Column {
  text?: Text;
}

interface Row {
  playlistItemData?: { videoId?: string; playlistSetVideoId?: string };
  musicItemRendererDisplayPolicy?: string;
  flexColumns?: { musicResponsiveListItemFlexColumnRenderer?: Column }[];
  fixedColumns?: { musicResponsiveListItemFixedColumnRenderer?: Column }[];
  overlay?: unknown;
  menu?: unknown;
}

interface EditAction {
  action: string;
  addedVideoId?: string;
  removedVideoId?: string;
  setVideoId?: string;
  movedSetVideoIdSuccessor?: string;
}

const SONG_TYPE = 'MUSIC_VIDEO_TYPE_ATV';
/** Everything else that is music. Podcasts have no song version */
const VIDEO_TYPES = new Set([
  'MUSIC_VIDEO_TYPE_OMV',
  'MUSIC_VIDEO_TYPE_UGC',
  'MUSIC_VIDEO_TYPE_OFFICIAL_SOURCE_MUSIC',
  'MUSIC_VIDEO_TYPE_PRIVATELY_OWNED_TRACK',
]);

/** The songs filter of the search page */
const ONLY_SONGS = 'EgWKAQIIAWoMEA4QChADEAQQCRAF';
const SEARCHES_AT_ONCE = 3;
const MAX_FAILED_SEARCHES = 5;
const MAX_SECONDS_APART = 5;
const REMOVE_AT_ONCE = 50;

const collect = <T>(node: unknown, key: string): T[] => {
  if (!node || typeof node !== 'object') return [];
  return Object.entries(node).flatMap(([name, value]) =>
    name === key ? [value as T] : collect<T>(value, key),
  );
};

const find = <T>(node: unknown, key: string) => collect<T>(node, key).at(0);

export const textOf = (text?: Text) =>
  text?.simpleText ?? text?.runs?.map((run) => run.text).join('') ?? '';

const toSeconds = (text: string) =>
  /^\d+(?:[:.]\d\d){1,2}$/.test(text)
    ? text.split(/[:.]/).reduce((sum, part) => sum * 60 + Number(part), 0)
    : undefined;

const toSong = (row: Row): Song => {
  const [title = '', details = ''] = (row.flexColumns ?? []).map((column) =>
    textOf(column.musicResponsiveListItemFlexColumnRenderer?.text),
  );
  // Artist & Artist • Album • 3:45, in a playlist only the artists
  const parts = details.split('•').map((part) => part.trim());
  const length = textOf(
    row.fixedColumns?.[0]?.musicResponsiveListItemFixedColumnRenderer?.text,
  );
  return {
    videoId: row.playlistItemData?.videoId,
    title: title.trim(),
    artists: parts[0],
    seconds: toSeconds(length.trim() || parts[parts.length - 1]),
    type: find<string>([row.overlay, row.flexColumns], 'musicVideoType'),
    playable:
      row.musicItemRendererDisplayPolicy !==
      'MUSIC_ITEM_RENDERER_DISPLAY_POLICY_GREY_OUT',
  };
};

const toEntry = (row: Row, position: number): Entry | undefined => {
  // Songs that are gone only have their ids in the menu entry that removes them
  const remove = collect<{ actions?: EditAction[] }>(
    row.menu,
    'playlistEditEndpoint',
  )
    .flatMap(({ actions }) => actions ?? [])
    .find(({ action }) => action === 'ACTION_REMOVE_VIDEO');
  const setVideoId =
    row.playlistItemData?.playlistSetVideoId ?? remove?.setVideoId;
  if (!setVideoId) return undefined;

  const song = toSong(row);
  return {
    ...song,
    videoId: song.videoId ?? remove?.removedVideoId,
    setVideoId,
    position,
  };
};

/** Reads all pages of a playlist */
export const readPlaylist = async (
  request: Request,
  playlistId: string,
  signal: AbortSignal,
  onProgress: (count: number) => void,
) => {
  const entries: Entry[] = [];
  const seen = new Set<string>();
  let count = 0;
  let answer = await request('/browse', { browseId: `VL${playlistId}` });
  // Not the whole answer: the page can also suggest other songs
  let part = find<unknown>(answer, 'musicPlaylistShelfRenderer');
  if (!part) throw new Error('No songs in the answer');

  while (true) {
    signal.throwIfAborted();
    for (const row of collect<Row>(part, 'musicResponsiveListItemRenderer')) {
      const entry = toEntry(row, ++count);
      if (entry) entries.push(entry);
    }
    onProgress(count);

    const continuation =
      find<{ token?: string }>(
        find(part, 'continuationItemRenderer'),
        'continuationCommand',
      )?.token ??
      find<{ continuation?: string }>(part, 'nextContinuationData')
        ?.continuation;
    if (!continuation) return entries;
    if (seen.has(continuation)) throw new Error('The same page again');
    seen.add(continuation);

    answer = await request('/browse', { continuation });
    part =
      find<unknown>(answer, 'appendContinuationItemsAction') ??
      find<unknown>(answer, 'musicPlaylistShelfContinuation');
    // Never go on with a part of the playlist as if it were all of it
    if (!part) throw new Error('A page of the playlist is missing');
  }
};

// Additions like (Official Video), but not (Live) or (Remix)
const VIDEO_WORDS =
  /\s*[([]\s*(?:(?:official|music|lyrics?|audio|video|visuali[sz]er|clip|hd|hq|4k|mv|m\/v)\s*)+[)\]]/gi;

/** The same for all versions of a song, empty if the title or artist is missing */
const songKey = ({ title, artists }: Song) => {
  const artist = normalizeArtist(artists);
  // It evens out case and spaces, which fits titles as well
  let name = normalizeArtist(title.replace(VIDEO_WORDS, '')).replace(
    /[’‘`´]/g,
    "'",
  );
  if (name.startsWith(`${artist} - `)) name = name.slice(artist.length + 3);
  if (!artist || !name) return '';

  const names = artist.split(/,|&/).map((it) => it.trim());
  return JSON.stringify([name, names.sort()]);
};

/** Songs that can't be played stay out, a dead one would replace a good one */
export const findDuplicates = (entries: Entry[]) => {
  const videos = new Map<string, Entry>();
  const songs = new Map<string, Entry>();
  const duplicates: Duplicate[] = [];

  for (const entry of entries) {
    if (!entry.playable || !entry.videoId) continue;

    const key = songKey(entry);
    const sameVideo = videos.get(entry.videoId);
    const first = sameVideo ?? songs.get(key);
    if (first) duplicates.push({ entry, first, sameVideo: !!sameVideo });

    if (!sameVideo) videos.set(entry.videoId, entry);
    if (key && !songs.has(key)) songs.set(key, entry);
  }
  return duplicates;
};

/** The song that is certainly the same as the video, from a search answer */
export const pickSong = (video: Song, answer: unknown) => {
  const key = songKey(video);
  return collect<Row>(answer, 'musicResponsiveListItemRenderer')
    .map(toSong)
    .find(
      (song): song is Swap['song'] =>
        !!key &&
        !!song.videoId &&
        song.playable &&
        song.type === SONG_TYPE &&
        songKey(song) === key &&
        Math.abs((song.seconds ?? NaN) - (video.seconds ?? NaN)) <=
          MAX_SECONDS_APART,
    );
};

export interface Search {
  total: number;
  checked: number;
  swaps: Swap[];
}

/** Looks up the song of every video. Rejects never, failed ones stay unchecked */
export const findSwaps = async (
  request: Request,
  entries: Entry[],
  signal: AbortSignal,
  onProgress: (search: Search) => void,
) => {
  // They are in the list of duplicates: other copies of a video, and videos
  // whose song is there already, maybe from another album
  const copies = new Set(
    findDuplicates(entries)
      .filter(({ sameVideo }) => sameVideo)
      .map(({ entry }) => entry),
  );
  const songs = new Set(
    entries
      .filter(({ playable, type }) => playable && type === SONG_TYPE)
      .map(songKey),
  );
  const videos = entries.filter(
    (entry) =>
      entry.playable &&
      !copies.has(entry) &&
      !songs.has(songKey(entry)) &&
      VIDEO_TYPES.has(entry.type ?? '') &&
      entry.seconds !== undefined &&
      songKey(entry),
  );
  const taken = new Set(entries.map((entry) => entry.videoId));
  const swaps: Swap[] = [];
  let next = 0;
  let checked = 0;
  let failed = 0;
  const report = () =>
    onProgress({
      total: videos.length,
      checked,
      swaps: [...swaps].sort((a, b) => a.entry.position - b.entry.position),
    });

  const work = async () => {
    while (
      next < videos.length &&
      failed < MAX_FAILED_SEARCHES &&
      !signal.aborted
    ) {
      const entry = videos[next++];
      try {
        const song = pickSong(
          entry,
          await request('/search', {
            query: `${entry.title} ${entry.artists}`,
            params: ONLY_SONGS,
          }),
        );
        if (song && !taken.has(song.videoId)) {
          taken.add(song.videoId);
          swaps.push({ entry, song });
        }
        checked++;
      } catch (error) {
        failed++;
        console.warn('[playlist-tools] search failed', error);
      }
      if (!signal.aborted) report();
    }
  };
  report();
  await Promise.all(Array.from({ length: SEARCHES_AT_ONCE }, work));
};

const edit = async (
  request: Request,
  playlistId: string,
  actions: EditAction[],
) => {
  const answer = (await request('/browse/edit_playlist', {
    playlistId,
    actions,
  })) as { status?: string } | undefined;
  if (answer?.status !== 'STATUS_SUCCEEDED') {
    throw new Error(`The playlist was not changed: ${answer?.status}`);
  }
  return answer;
};

const removeAction = ({ setVideoId, videoId }: Entry): EditAction => ({
  action: 'ACTION_REMOVE_VIDEO',
  setVideoId,
  removedVideoId: videoId,
});

/** Stops at the first error, or before the next request once `signal` aborts */
export const removeEntries = async (
  request: Request,
  playlistId: string,
  entries: Entry[],
  signal: AbortSignal,
  onProgress: (done: number) => void,
): Promise<Outcome> => {
  let done = 0;
  while (done < entries.length && !signal.aborted) {
    const batch = entries.slice(done, done + REMOVE_AT_ONCE);
    try {
      await edit(request, playlistId, batch.map(removeAction));
    } catch (error) {
      console.error('[playlist-tools] remove failed', error);
      return { done, failed: { step: 'remove', entry: batch[0] } };
    }
    done += batch.length;
    onProgress(done);
  }
  return { done };
};

/**
 * Adds the song, moves it in front of the video and only then removes the
 * video. An error on the way leaves one too many, never one too few.
 */
export const replaceVideos = async (
  request: Request,
  playlistId: string,
  swaps: Swap[],
  signal: AbortSignal,
  onProgress: (done: number) => void,
): Promise<Outcome> => {
  let done = 0;
  for (const { entry, song } of swaps) {
    if (signal.aborted) break;

    let step: Step = 'add';
    try {
      const added = await edit(request, playlistId, [
        { action: 'ACTION_ADD_VIDEO', addedVideoId: song.videoId },
      ]);
      step = 'move';
      const setVideoId = find<{ setVideoId?: string }>(
        added,
        'playlistEditVideoAddedResultData',
      )?.setVideoId;
      if (!setVideoId) throw new Error('No place of the added song');
      await edit(request, playlistId, [
        {
          action: 'ACTION_MOVE_VIDEO_BEFORE',
          setVideoId,
          movedSetVideoIdSuccessor: entry.setVideoId,
        },
      ]);
      step = 'remove';
      await edit(request, playlistId, [removeAction(entry)]);
    } catch (error) {
      console.error('[playlist-tools] replace failed', step, error);
      return { done, failed: { step, entry } };
    }
    onProgress(++done);
  }
  return { done };
};
