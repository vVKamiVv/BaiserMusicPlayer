import { expect, test } from '@playwright/test';

import { getMiniLyrics } from '../src/plugins/synced-lyrics/mini-lyrics';

import type { ProviderState } from '../src/plugins/synced-lyrics/providers';

const searching: ProviderState = { state: 'fetching', data: null, error: null };
const nothing: ProviderState = { state: 'done', data: null, error: null };
const found = (text: string, timed = true): ProviderState => ({
  state: 'done',
  data: {
    title: 'Song',
    artists: ['Artist'],
    ...(timed
      ? {
          lines: [
            { time: '0:01', timeInMs: 1000, duration: 1, text, status: 'current' },
          ],
        }
      : { lyrics: text }),
  },
  error: null,
});
const text = (...args: Parameters<typeof getMiniLyrics>) => {
  const { state, lines } = getMiniLyrics(...args);
  return lines[0]?.text ?? state;
};

test('the mini player finds timed lyrics from any source', () => {
  const lyrics = {
    YTMusic: found('no times', false),
    LRCLib: found('from LRCLib'),
    LyricsGenius: nothing,
  };
  // YTMusic is the one the lyrics tab starts with
  expect(text(lyrics, [undefined, 'YTMusic'])).toBe('from LRCLib');

  lyrics.YTMusic = found('from YTMusic');
  expect(text(lyrics, [null, 'YTMusic'])).toBe('from YTMusic');
  expect(text(lyrics, ['LRCLib', 'YTMusic'])).toBe('from LRCLib');

  // What the user picked for this song comes first
  lyrics.LRCLib.data!.chosen = true;
  expect(text(lyrics, ['YTMusic', 'YTMusic'])).toBe('from LRCLib');
});

test('the mini player only says "no lyrics" once every source has answered', () => {
  const lyrics = {
    YTMusic: nothing,
    LRCLib: searching,
    LyricsGenius: found('no times', false),
  };
  expect(text(lyrics, ['YTMusic'])).toBe('loading');

  lyrics.LRCLib = { state: 'error', data: null, error: new Error('offline') };
  expect(text(lyrics, ['YTMusic'])).toBe('none');
});
