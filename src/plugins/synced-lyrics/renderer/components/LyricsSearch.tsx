import { IconSearch } from '@mdui/icons/search.js';
import { createSignal, For, onMount, Show } from 'solid-js';

import { t } from '@/i18n';
import { getSongInfo } from '@/providers/song-info-front';
import { LitElementWrapper } from '@/solit';

import { getLyricsChoice, setLyricsChoice } from '../../lyrics-choice';
import { cleanTitle, isAltered } from '../../original-song';
import { ProviderNames } from '../../providers';
import { providers } from '../../providers/renderer';
import { lyricsStore, retrySearch } from '../store';

import type { LRCLIBItem } from '../../providers/LRCLib';

const formatLength = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${Math.floor(seconds % 60)
    .toString()
    .padStart(2, '0')}`;

/** What to look for first: the lyrics shown now, or else the song's name */
const firstQuery = () => {
  const found = lyricsStore.lyrics[ProviderNames.LRCLib].data;
  const { title, alternativeTitle, artist } = getSongInfo();
  // The channel of a nightcore isn't the artist, and neither is one in LRCLIB
  const [name, by] =
    found && !isAltered(found.title, found.artists[0])
      ? [found.title, found.artists[0]]
      : [title, isAltered(title, alternativeTitle) ? '' : artist];
  return `${cleanTitle(name) || name} ${by}`.trim();
};

export const LyricsSearch = (props: {
  /** `id` is null if the lyrics are to be found automatically again */
  onChoose: (id: number | null) => void;
}) => {
  const { videoId } = getSongInfo();
  const chosenId = getLyricsChoice(videoId)?.id;
  const shownId = lyricsStore.lyrics[ProviderNames.LRCLib].data?.entry?.id;

  const [query, setQuery] = createSignal(firstQuery());
  const [results, setResults] = createSignal<LRCLIBItem[]>([]);
  const [state, setState] = createSignal<'searching' | 'done' | 'error'>(
    'done',
  );

  let latest: symbol | undefined;
  const search = async () => {
    const text = query().trim();
    if (!text) return;

    const current = Symbol(text);
    latest = current;
    setState('searching');
    try {
      const found = await providers[ProviderNames.LRCLib].searchText(
        text,
        shownId,
      );
      if (latest !== current) return;
      setResults(found);
      setState('done');
    } catch (error) {
      if (latest !== current) return;
      console.error('[synced-lyrics] The lyrics search failed:', error);
      setResults([]);
      setState('error');
    }
  };

  const choose = (id: number | null) => {
    // The song may have changed while the panel was open
    if (getSongInfo().videoId === videoId) {
      setLyricsChoice(videoId, id === null ? null : { id });
      retrySearch(ProviderNames.LRCLib, getSongInfo());
    }
    props.onChoose(id);
  };

  let input: HTMLInputElement | undefined;
  onMount(() => {
    input?.focus();
    input?.select();
    search();
  });

  const message = () => {
    if (state() !== 'done') {
      return t(`plugins.synced-lyrics.lyrics-search.${state()}`);
    }
    return results().length
      ? ''
      : t('plugins.synced-lyrics.lyrics-search.nothing');
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        search();
      }}
    >
      <div class="lyrics-search-field">
        <input
          aria-label={t('plugins.synced-lyrics.lyrics-search.tooltip')}
          onInput={(e) => setQuery(e.currentTarget.value)}
          placeholder={t('plugins.synced-lyrics.lyrics-search.placeholder')}
          ref={(element) => (input = element)}
          type="text"
          value={query()}
        />
        <button
          aria-label={t('plugins.synced-lyrics.lyrics-search.tooltip')}
          type="submit"
        >
          <LitElementWrapper elementClass={IconSearch} />
        </button>
      </div>

      <Show when={message()}>
        <div class="lyrics-search-message" role="status">
          {message()}
        </div>
      </Show>

      <ul class="lyrics-search-results">
        <For each={results()}>
          {(item) => (
            <li>
              <button
                aria-current={item.id === shownId}
                onClick={() => choose(item.id)}
                type="button"
              >
                <span class="lyrics-search-title">{item.trackName}</span>
                <span class="lyrics-search-length">
                  {formatLength(item.duration)}
                </span>
                <span class="lyrics-search-details">
                  {[item.artistName, item.albumName]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
                <span class="lyrics-search-kind">
                  {t(
                    `plugins.synced-lyrics.lyrics-search.${
                      item.syncedLyrics ? 'synced' : 'plain'
                    }`,
                  )}
                </span>
              </button>
            </li>
          )}
        </For>
      </ul>

      <Show when={chosenId !== undefined}>
        <button
          class="lyrics-search-auto"
          onClick={() => choose(null)}
          type="button"
        >
          {t('plugins.synced-lyrics.lyrics-search.auto')}
        </button>
      </Show>
    </form>
  );
};
