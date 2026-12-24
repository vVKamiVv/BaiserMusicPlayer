import { createMemo, createSignal, runWithOwner } from 'solid-js';
import { createStore } from 'solid-js/store';

import { getSongInfo } from '@/providers/song-info-front';

import { reactiveOwner } from './reactive-root';

import { areJapanese } from '../lyrics-language';
import {
  type ProviderName,
  providerNames,
  type ProviderState,
} from '../providers';
import { providers } from '../providers/renderer';

import type { LyricProvider } from '../types';
import type { SongInfo } from '@/providers/song-info';

type LyricsStore = {
  provider: ProviderName;
  current: ProviderState;
  lyrics: Record<ProviderName, ProviderState>;
};

const initialData = () =>
  providerNames.reduce(
    (acc, name) => {
      acc[name] = { state: 'fetching', data: null, error: null };
      return acc;
    },
    {} as LyricsStore['lyrics'],
  );

export const [lyricsStore, setLyricsStore] = createStore<LyricsStore>({
  provider: providerNames[0],
  lyrics: initialData(),
  get current(): ProviderState {
    return this.lyrics[this.provider];
  },
});

// While a menu of the picker is open, the picker must stay visible
export const [pickerMenuOpen, setPickerMenuOpen] = createSignal(false);

export const currentLyrics = runWithOwner(reactiveOwner, () =>
  createMemo(() => {
    const provider = lyricsStore.provider;
    return lyricsStore.lyrics[provider];
  }),
)!;

export const currentTexts = runWithOwner(reactiveOwner, () =>
  createMemo(() => {
    const data = currentLyrics().data;
    return (
      data?.lines?.map((line) => line.text) ?? data?.lyrics?.split('\n') ?? []
    );
  }),
)!;

export const isJapaneseSong = runWithOwner(reactiveOwner, () =>
  createMemo(() => areJapanese(currentTexts())),
)!;

type VideoId = string;

type SearchCacheData = Record<ProviderName, ProviderState>;
interface SearchCache {
  state: 'loading' | 'done';
  data: SearchCacheData;
}

// TODO: Maybe use localStorage for the cache.
const searchCache = new Map<VideoId, SearchCache>();

// The latest retry of each video and provider; an older one, or the first
// search, that finishes later must not overwrite its result
const latestRetries = new Map<string, symbol>();
const retryKeyOf = (videoId: VideoId, provider: ProviderName) =>
  `${videoId}:${provider}`;

// weird bug with solid-js
const copyOf = (data: SearchCache['data']) =>
  JSON.parse(JSON.stringify(data), (key, value: unknown) =>
    // The last line goes on forever, which JSON turns into null
    key === 'duration' && value === null ? Infinity : value,
  ) as SearchCache['data'];

export const fetchLyrics = (info: SongInfo) => {
  if (searchCache.has(info.videoId)) {
    const cache = searchCache.get(info.videoId)!;

    // If some searches still run, they add their results themselves
    if (getSongInfo().videoId === info.videoId) {
      setLyricsStore('lyrics', () => copyOf(cache.data));
    }

    return;
  }

  const cache: SearchCache = {
    state: 'loading',
    data: initialData(),
  };

  searchCache.set(info.videoId, cache);
  if (getSongInfo().videoId === info.videoId) {
    setLyricsStore('lyrics', () => copyOf(cache.data));
  }

  const tasks: Promise<void>[] = [];
  const isOutdated = (retryKey: string) =>
    searchCache.get(info.videoId) !== cache || latestRetries.has(retryKey);

  // prettier-ignore
  for (
    const [providerName, provider] of Object.entries(providers) as [
    ProviderName,
    LyricProvider,
  ][]
    ) {
    const pCache = cache.data[providerName];
    const retryKey = retryKeyOf(info.videoId, providerName);

    tasks.push(
      provider
        .search(info)
        .then((res) => {
          if (isOutdated(retryKey)) return;

          pCache.state = 'done';
          pCache.data = res;

          if (getSongInfo().videoId === info.videoId) {
            setLyricsStore('lyrics', (old) => {
              return {
                ...old,
                [providerName]: {
                  state: 'done',
                  data: res ? { ...res } : null,
                  error: null,
                },
              };
            });
          }
        })
        .catch((error: Error) => {
          if (isOutdated(retryKey)) return;

          pCache.state = 'error';
          pCache.error = error;

          console.error(error);

          if (getSongInfo().videoId === info.videoId) {
            setLyricsStore('lyrics', (old) => {
              return {
                ...old,
                [providerName]: { state: 'error', error, data: null },
              };
            });
          }
        }),
    );
  }

  Promise.allSettled(tasks).then(() => {
    cache.state = 'done';
  });
};

/** Forgets all results, for when a setting changes what is found */
export const searchAgain = () => {
  searchCache.clear();
  latestRetries.clear();

  const info = getSongInfo();
  if (info.videoId) fetchLyrics(info);
};

export const setLyricsResult = (
  provider: ProviderName,
  videoId: VideoId,
  state: ProviderState,
) => {
  const cached = searchCache.get(videoId)?.data[provider];
  if (cached) Object.assign(cached, state);

  // The song may have changed while searching
  if (getSongInfo().videoId !== videoId) return;
  setLyricsStore('lyrics', (old) => ({ ...old, [provider]: state }));
};

export const retrySearch = (provider: ProviderName, info: SongInfo) => {
  const retryKey = retryKeyOf(info.videoId, provider);
  const retry = Symbol(retryKey);
  latestRetries.set(retryKey, retry);

  setLyricsResult(provider, info.videoId, {
    state: 'fetching',
    data: null,
    error: null,
  });

  const finish = (state: ProviderState) => {
    if (latestRetries.get(retryKey) !== retry) return;
    setLyricsResult(provider, info.videoId, state);
  };

  providers[provider]
    .search(info)
    .then((res) => finish({ state: 'done', data: res, error: null }))
    .catch((error: Error) => finish({ state: 'error', data: null, error }));
};
