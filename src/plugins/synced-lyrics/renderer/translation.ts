import {
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  runWithOwner,
  untrack,
} from 'solid-js';

import { getSongInfo } from '@/providers/song-info-front';

import { type GeniusTranslation, getGeniusTranslation } from './genius';
import { reactiveOwner } from './reactive-root';
import { config, isVisible } from './renderer';
import { currentTexts, lyricsStore } from './store';

import { providerNames } from '../providers';
import {
  lineKey,
  linesToTranslate,
  parseAnswer,
  toBatches,
  toServiceCode,
} from '../translation';

type Translations = Map<string, string>;

const [fromGenius, setFromGenius] = createSignal<GeniusTranslation>();
const [fromGoogle, setFromGoogle] = createSignal<Translations>(new Map());

export const translationOf = (line: string) => {
  if (!config()?.translation) return undefined;
  const key = lineKey(line);
  return fromGenius()?.lines.get(key) ?? fromGoogle().get(key);
};

/** Who made the translation that is shown. Null without one. */
export const translationCredit = () => {
  const geniusUrl = fromGenius()?.url;
  const google = fromGoogle().size > 0;
  return config()?.translation && (geniusUrl || google)
    ? { geniusUrl, google }
    : null;
};

const translationLanguage = () =>
  config()?.translationLanguage ??
  window.mainConfig.get('options.language') ??
  'en';

const fetchTranslations = async (
  lines: string[],
  language: string,
): Promise<Translations> => {
  const query = new URLSearchParams({
    client: 'gtx',
    sl: 'auto',
    tl: language,
    dt: 't',
  });
  const translated = await Promise.all(
    toBatches(lines).map(async (batch) => {
      const response = await fetch(
        `https://translate.googleapis.com/translate_a/single?${query.toString()}`,
        {
          method: 'POST',
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          body: new URLSearchParams({ q: batch.join('\n') }),
        },
      );
      if (!response.ok) throw new Error(`bad HTTPStatus(${response.status})`);
      return parseAnswer(await response.json(), batch, language);
    }),
  );
  return new Map(translated.flat());
};

const cache = new Map<string, Promise<Translations>>();

const getTranslations = (request: string) => {
  let result = cache.get(request);
  if (!result) {
    const [language, ...lines] = request.split('\n');
    result = fetchTranslations(lines, language).catch((error: Error) => {
      console.warn('[synced-lyrics] No translation:', error);
      // Tried again when the lyrics are shown the next time
      cache.delete(request);
      return new Map<string, string>();
    });
    cache.set(request, result);
  }
  return result;
};

/** Only asks for the lyrics that are on screen, and only with the option on */
export const translateShownLyrics = () =>
  runWithOwner(reactiveOwner, () => {
    const request = createMemo(() => {
      if (!config()?.translation || !isVisible()) return '';
      // The shown lyrics can change until all sources have answered
      if (
        providerNames.some(
          (name) => lyricsStore.lyrics[name].state === 'fetching',
        )
      ) {
        return '';
      }
      const lines = linesToTranslate(currentTexts());
      if (!lines.length) return '';
      return [
        getSongInfo().videoId,
        translationLanguage(),
        config()?.translationSource,
        ...lines,
      ].join('\n');
    });

    createEffect(() => {
      setFromGenius(undefined);
      setFromGoogle(new Map<string, string>());
      if (!request()) return;

      let outdated = false;
      onCleanup(() => (outdated = true));

      const [, language, source, ...lines] = request().split('\n');
      const translate = async () => {
        const genius = await getGeniusTranslation(language, lines);
        if (outdated) return;
        setFromGenius(genius);
        if (source === 'only-genius') return;

        const missing = lines.filter((line) => !genius?.lines.has(line));
        if (!missing.length) return;
        const google = await getTranslations(
          [toServiceCode(language), ...missing].join('\n'),
        );
        if (!outdated) setFromGoogle(google);
      };
      untrack(translate);
    });
  });
