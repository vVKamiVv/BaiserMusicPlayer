import { nextTrack } from './player-ui';
import { getVideo } from './queue-loader';

import type { MusicPlayer } from '@/types/music-player';
import type { VideoDataChangeValue } from '@/types/player-api-events';
import type { QueueElement } from '@/types/queue';

export type Artist = { name: string; channelId?: string };

/** Tells whether a song by these artists should be skipped */
type SkipRule = (artists: Artist[]) => boolean | Promise<boolean>;

export const normalizeArtist = (name: string) =>
  name
    .normalize('NFKC')
    .replace(/\s*-\s*topic\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

/** Without both IDs, such as for artists typed in by hand, the name decides */
export const isSameArtist = (a: Artist, b: Artist) =>
  a.channelId && b.channelId
    ? a.channelId === b.channelId
    : normalizeArtist(a.name) === normalizeArtist(b.name);

const getQueue = () =>
  document
    .querySelector<QueueElement>('#queue')
    ?.queue?.store?.store.getState()
    .queue.items.map(getVideo) ?? [];

const readByline = (video: ReturnType<typeof getVideo>): Artist[] => {
  // Artist & Artist • Album • Year
  const runs = video?.longBylineText?.runs ?? [];
  const end = runs.findIndex(({ text }) => text.trim() === '•');

  return runs
    .slice(0, end < 0 ? undefined : end)
    .flatMap(({ text, navigationEndpoint }) => {
      const channelId = navigationEndpoint?.browseEndpoint?.browseId;
      if (channelId) return [{ name: text, channelId }];

      // Artists without a page of their own can share one text
      return [...new Set([text, ...text.split(/,|&/)])]
        .map((name) => ({ name: name.trim() }))
        .filter(({ name }) => /[\p{L}\p{N}]/u.test(name));
    });
};

export const getArtists = (videoId?: string) =>
  readByline(getQueue().find((video) => video?.videoId === videoId));

export const findQueuedArtist = (channelId: string) =>
  getQueue()
    .flatMap(readByline)
    .find((artist) => artist.channelId === channelId);

/**
 * Songs are only skipped when playback moved on to them: what the user starts,
 * or goes back to, should play.
 */
export const hasMovedOn = (
  queue: (string | undefined)[],
  from: string | undefined,
  to: string,
) => {
  const before = from ? queue.indexOf(from) : -1;
  const now = queue.indexOf(to);
  if (before < 0 || now < 0 || before === now) return false;

  const startedOver = now === 0 && before === queue.length - 1;
  return now > before || startedOver;
};

// One for all plugins, so a song that two of them reject is skipped once
const rules = new Set<SkipRule>();
const skippedInARow = new Set<string>();
let player: MusicPlayer | undefined;
let lastVideoId: string | undefined;

const isRejected = async (videoId: string) => {
  const artists = getArtists(videoId);
  for (const rule of rules) {
    if (await rule(artists)) return true;
  }
  return false;
};

const onVideoDataChange = async (
  name: string,
  { videoId }: VideoDataChangeValue,
) => {
  if (name !== 'dataloaded') return;

  const movedOn = hasMovedOn(
    getQueue().map((video) => video?.videoId),
    lastVideoId,
    videoId,
  );
  lastVideoId = videoId;

  // Seen before means that the whole queue is rejected, and it is on repeat
  const skip =
    movedOn && !skippedInARow.has(videoId) && (await isRejected(videoId));
  if (videoId !== lastVideoId) return;

  if (skip) {
    skippedInARow.add(videoId);
    nextTrack();
  } else {
    skippedInARow.clear();
  }
};

export const addSkipRule = (api: MusicPlayer, rule: SkipRule) => {
  if (!rules.size) {
    player = api;
    lastVideoId = api.getVideoData()?.video_id;
    api.addEventListener('videodatachange', onVideoDataChange);
  }
  rules.add(rule);

  return () => {
    rules.delete(rule);
    if (!rules.size) {
      player?.removeEventListener('videodatachange', onVideoDataChange);
    }
  };
};
