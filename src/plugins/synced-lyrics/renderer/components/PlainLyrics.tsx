import { createEffect, createMemo, createSignal, Show } from 'solid-js';

import { createFurigana, Furigana } from './Furigana';

import { config } from '../renderer';
import { isJapaneseSong } from '../store';
import { translationOf } from '../translation';
import {
  canonicalize,
  convertChineseCharacter,
  romanize,
  simplifyUnicode,
} from '../utils';

interface PlainLyricsProps {
  line: string;
}

export const PlainLyrics = (props: PlainLyricsProps) => {
  const [romanization, setRomanization] = createSignal('');
  const text = createMemo(() => {
    let line = props.line;
    const convertChineseText = config()?.convertChineseCharacter;
    if (convertChineseText && convertChineseText !== 'disabled') {
      line = convertChineseCharacter(line, convertChineseText);
    }
    return line;
  });
  const furigana = createFurigana(text);

  createEffect(() => {
    if (!config()?.romanization) return;

    const input = canonicalize(text());
    romanize(input, isJapaneseSong()).then((result) => {
      setRomanization(canonicalize(result));
    });
  });

  return (
    <div
      class={`${
        props.line.match(/^\[.+\]$/s) ? 'lrc-header' : ''
      } text-lyrics description ytmusic-description-shelf-renderer`}
      style={{
        'display': 'flex',
        'flex-direction': 'column',
      }}
    >
      <Show
        fallback={
          <yt-formatted-string
            text={{
              runs: [{ text: text() }],
            }}
          />
        }
        when={furigana()}
      >
        {(pieces) => (
          <span lang="ja">
            <Furigana pieces={pieces()} />
          </span>
        )}
      </Show>
      <Show
        when={
          config()?.romanization &&
          simplifyUnicode(text()) !== simplifyUnicode(romanization())
        }
      >
        <yt-formatted-string
          class="romaji"
          text={{
            runs: [{ text: romanization() }],
          }}
        />
      </Show>
      <Show when={translationOf(props.line)}>
        {(translation) => (
          <span class="translation" dir="auto">
            {translation()}
          </span>
        )}
      </Show>
    </div>
  );
};
