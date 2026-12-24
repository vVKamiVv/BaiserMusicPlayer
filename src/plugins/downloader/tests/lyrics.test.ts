import { expect, test } from '@playwright/test';
import NodeID3 from 'node-id3';

import { findLyrics, getLyricsArgs, getLyricsTags } from '../main/lyrics';

const song = {
  videoId: 'aaaaaaaaaaa',
  title: 'Halo',
  artist: 'Beyoncé',
  album: 'I Am… Sasha Fierce',
  songDuration: 261,
};
const entry = {
  id: 1,
  trackName: 'Halo',
  artistName: 'Beyoncé',
  albumName: 'I Am… Sasha Fierce',
  duration: 261,
  instrumental: false,
  plainLyrics: 'Remember those walls = I built\n光が',
  syncedLyrics: '[00:00.00]Remember those walls = I built\n[01:05.50]光が',
};
const answer = (body: unknown, status = 200) =>
  (() =>
    Promise.resolve(
      new Response(JSON.stringify(body), { status }),
    )) as typeof fetch;

test('lyrics end up in the tags of an mp3', async () => {
  const lyrics = await findLyrics(song, answer([entry]));
  const file = NodeID3.write(getLyricsTags(lyrics!), Buffer.from('sound'));
  const tags = NodeID3.read(file);

  expect(tags.unsynchronisedLyrics?.text).toBe(entry.plainLyrics);
  expect(tags.synchronisedLyrics?.[0].synchronisedText).toEqual([
    { text: 'Remember those walls = I built', timeStamp: 0 },
    { text: '光が', timeStamp: 65_500 },
  ]);
});

test('other formats get them from ffmpeg', async () => {
  const lyrics = await findLyrics(song, answer([entry]));
  expect(getLyricsArgs(lyrics!)).toEqual([
    '-metadata',
    `lyrics=${entry.plainLyrics}`,
    '-metadata',
    `syncedlyrics=${entry.syncedLyrics}`,
  ]);

  const plain = await findLyrics(
    song,
    answer([{ ...entry, syncedLyrics: '' }]),
  );
  expect(getLyricsArgs(plain!)).toHaveLength(2);
  expect(getLyricsTags(plain!)).not.toHaveProperty('synchronisedLyrics');
});

test('missing lyrics and a broken service are no error', async () => {
  expect(await findLyrics(song, answer([]))).toBeNull();
  expect(await findLyrics(song, answer('no', 503))).toBeNull();
  expect(await findLyrics(song, answer({ error: 1 }))).toBeNull();
  expect(
    await findLyrics(song, () => Promise.reject(new Error('offline'))),
  ).toBeNull();
});
