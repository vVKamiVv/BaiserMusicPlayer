import { test, expect } from '@playwright/test';

import {
  autoloadCaptions,
  getCaptionTracks,
  hasCaptions,
} from '../src/plugins/captions-selector/tracks';

// Like YTM's player: the list can come up empty and fills on the next load,
// and a language chosen while it is empty is ignored.
const createApi = (languages: string[], kind?: string) => {
  const state = {
    tracks: [] as { languageCode: string }[],
    track: {} as { languageCode?: string },
    chosen: 0,
  };
  const api = {
    getPlayerResponse: () => ({
      captions: {
        playerCaptionsTracklistRenderer: {
          captionTracks: languages.map((languageCode) => ({
            languageCode,
            kind,
          })),
        },
      },
    }),
    loadModule: () => {
      state.tracks = languages.map((languageCode) => ({ languageCode }));
    },
    getOption: (_: string, key: 'track' | 'tracklist') =>
      key === 'track' ? state.track : state.tracks,
    setOption: (_: string, __: string, track: { languageCode: string }) => {
      state.chosen++;
      if (state.tracks.length) state.track = track;
    },
  } as unknown as Parameters<typeof getCaptionTracks>[0];

  return { api, state };
};

test('an empty caption list is loaded again', () => {
  const { api } = createApi(['en', 'de']);

  expect(hasCaptions(api)).toBe(true);
  expect(getCaptionTracks(api)).toHaveLength(2);
});

test('automatic captions alone do not count', () => {
  expect(hasCaptions(createApi(['ko'], 'asr').api)).toBe(false);
  expect(hasCaptions(createApi([]).api)).toBe(false);
});

test('the last language comes back after YTM renewed its captions', async () => {
  const { api, state } = createApi(['en', 'de']);
  const stop = autoloadCaptions(api, 'de');

  await expect.poll(() => state.chosen, { intervals: [10] }).toBe(1);
  state.tracks = [];
  state.track = {};

  await expect.poll(() => state.chosen, { intervals: [10] }).toBe(2);
  expect(state.track.languageCode).toBe('de');
  stop();
});

test('a song without the last language is left alone', async () => {
  const { api, state } = createApi(['en']);
  const stop = autoloadCaptions(api, 'de');

  await new Promise((resolve) => setTimeout(resolve, 700));
  expect(state.chosen).toBe(0);
  stop();
});
