import { expect, test } from '@playwright/test';

import { findAiArtist, readList } from '../src/plugins/skip-ai-music/list';
import {
  addSkipRule,
  getArtists,
  hasMovedOn,
  isSameArtist,
} from '../src/providers/skip-songs';

import type { MusicPlayer } from '../src/types/music-player';

const link = (text: string, browseId: string) => ({
  text,
  navigationEndpoint: { browseEndpoint: { browseId } },
});
const song = (videoId: string, ...runs: { text: string }[]) => ({
  playlistPanelVideoRenderer: { videoId, longBylineText: { runs } },
});

/** Plays the queue like YTM: next goes on, and starts over after the end */
const setup = (items: ReturnType<typeof song>[]) => {
  const ids = items.map((it) => it.playlistPanelVideoRenderer.videoId);
  let playing = ids[0];
  let nexts = 0;
  let onChange: (name: string, data: { videoId: string }) => void = () => {};
  const play = (videoId: string) => {
    playing = videoId;
    onChange('dataloaded', { videoId });
    onChange('dataupdated', { videoId });
  };
  const api = {
    getVideoData: () => ({ video_id: playing }),
    addEventListener: (_: string, listener: typeof onChange) => {
      onChange = listener;
    },
    removeEventListener: () => {
      onChange = () => {};
    },
  } as unknown as MusicPlayer;
  const next = () => {
    nexts++;
    play(ids[(ids.indexOf(playing) + 1) % ids.length]);
  };
  (globalThis as unknown as { document: unknown }).document = {
    querySelector: (selector: string) =>
      selector === '#queue'
        ? {
            queue: {
              store: { store: { getState: () => ({ queue: { items } }) } },
            },
          }
        : { click: next },
  };
  return {
    api,
    play,
    next,
    settle: async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      return playing;
    },
    nexts: () => nexts,
  };
};

const byArtist = (videoId: string, artist: string) =>
  song(videoId, link(artist, `UC${artist}`));

test('skips a song once, also when two plugins reject it', async () => {
  const { api, next, settle, nexts } = setup([
    byArtist('1', 'good'),
    byArtist('2', 'bad'),
    byArtist('3', 'good'),
  ]);
  const isBad = (artists: { name: string }[]) =>
    artists.some(({ name }) => name === 'bad');
  const removeFirst = addSkipRule(api, isBad);
  const removeSecond = addSkipRule(api, (artists) =>
    Promise.resolve(isBad(artists)),
  );

  next();
  expect(await settle()).toBe('3');
  expect(nexts()).toBe(2);

  removeFirst();
  removeSecond();
});

test('plays what the user starts or goes back to', async () => {
  const { api, play, settle } = setup([
    byArtist('1', 'bad'),
    byArtist('2', 'good'),
    byArtist('3', 'good'),
  ]);
  const remove = addSkipRule(api, ([artist]) => artist?.name === 'bad');

  play('2');
  play('1');
  expect(await settle()).toBe('1');
  play('not in the queue');
  play('1');
  expect(await settle()).toBe('1');

  remove();
});

test('stops skipping when the whole queue is rejected', async () => {
  const { api, next, settle, nexts } = setup([
    byArtist('1', 'bad'),
    byArtist('2', 'bad'),
    byArtist('3', 'bad'),
  ]);
  const remove = addSkipRule(api, () => true);

  next();
  await settle();
  expect(nexts()).toBeLessThan(6);

  remove();
});

test('knows which way playback moved', () => {
  const queue = ['a', 'b', 'c', 'd'];
  expect(hasMovedOn(queue, 'b', 'c')).toBe(true);
  expect(hasMovedOn(queue, 'c', 'b')).toBe(false);
  expect(hasMovedOn(queue, 'd', 'a')).toBe(true);
  expect(hasMovedOn(queue, 'c', 'a')).toBe(false);
  expect(hasMovedOn(['a'], 'a', 'a')).toBe(false);
  expect(hasMovedOn(queue, undefined, 'a')).toBe(false);
});

test('reads every artist of a song', () => {
  setup([
    song(
      'linked',
      link('Tyler, The Creator', 'UC1'),
      { text: ' & ' },
      link('Simon & Garfunkel', 'UC2'),
      { text: ' • ' },
      link('Album', 'MPRE1'),
    ),
    song('unlinked', { text: 'One & Two' }, { text: ' • ' }, { text: '2020' }),
  ]);

  expect(getArtists('linked')).toEqual([
    { name: 'Tyler, The Creator', channelId: 'UC1' },
    { name: 'Simon & Garfunkel', channelId: 'UC2' },
  ]);
  expect(getArtists('unlinked').map(({ name }) => name)).toEqual([
    'One & Two',
    'One',
    'Two',
  ]);
  expect(getArtists('missing')).toEqual([]);
});

test('tells artists apart by ID, or by name when one has none', () => {
  const nova = { name: 'Nova', channelId: 'UC1' };
  expect(isSameArtist(nova, { name: 'Nova', channelId: 'UC2' })).toBe(false);
  expect(isSameArtist(nova, { name: 'New name', channelId: 'UC1' })).toBe(true);
  expect(isSameArtist(nova, { name: ' nova - Topic' })).toBe(true);
});

test('finds AI artists by score, unless they are allowed', () => {
  const list = readList(
    JSON.stringify({
      artists: [
        { name: 'Robo', sh_score: 95 },
        { name: 'robo', sh_score: 10 },
        { name: 'Maybe', sh_score: 60 },
        { name: 'Unknown', sh_score: null },
        null,
      ],
    }),
  );
  const names = ['Human', 'ROBO'];

  expect(findAiArtist(names, list, 90, [])).toBe('ROBO');
  expect(findAiArtist(names, list, 96, [])).toBeUndefined();
  expect(findAiArtist(['Maybe', 'Unknown'], list, 90, [])).toBeUndefined();
  expect(findAiArtist(names, list, 90, [{ name: 'robo' }])).toBeUndefined();
  expect(() => readList('{"error":"moved"}')).toThrow();
});
