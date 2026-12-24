import {
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  runWithOwner,
} from 'solid-js';

import { reactiveOwner } from './reactive-root';
import { config, isVisible } from './renderer';
import { currentTexts } from './store';

import {
  lineKey,
  linesToTranslate,
  parseAnswer,
  toBatches,
  toServiceCode,
} from '../translation';

type Translations = Map<string, string>;

const [translations, setTranslations] = createSignal<Translations>(new Map());

export const translationOf = (line: string) =>
  config()?.translation ? translations().get(lineKey(line)) : undefined;

const translationLanguage = () =>
  toServiceCode(
    config()?.translationLanguage ??
      window.mainConfig.get('options.language') ??
      'en',
  );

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
      const lines = linesToTranslate(currentTexts());
      return lines.length ? [translationLanguage(), ...lines].join('\n') : '';
    });

    createEffect(() => {
      setTranslations(new Map<string, string>());
      if (!request()) return;

      let outdated = false;
      onCleanup(() => (outdated = true));
      getTranslations(request()).then((result) => {
        if (!outdated) setTranslations(result);
      });
    });
  });
