import {
  createEffect,
  For,
  Match,
  Show,
  Switch,
  createSignal,
  createMemo,
} from 'solid-js';
import { type VirtualizerHandle } from 'virtua/solid';

import { type LineLyrics } from '@/plugins/synced-lyrics/types';

import { createFurigana, Furigana } from './Furigana';

import { clickLine } from '../line-sync';
import { config, currentTime } from '../renderer';
import { isJapaneseSong } from '../store';
import { translationOf } from '../translation';
import {
  canonicalize,
  convertChineseCharacter,
  romanize,
  simplifyUnicode,
} from '../utils';

interface SyncedLineProps {
  scroller: VirtualizerHandle;
  index: number;

  line: LineLyrics;
  status: 'upcoming' | 'current' | 'previous';
}

const EmptyLine = (props: SyncedLineProps) => {
  const states = createMemo(() => {
    const defaultText = config()?.defaultTextString ?? '';
    return Array.isArray(defaultText) ? defaultText : [defaultText];
  });

  const index = createMemo(() => {
    const progress = currentTime() - props.line.timeInMs;
    const total = props.line.duration;

    const percentage = Math.min(1, progress / total);
    return Math.max(0, Math.floor((states().length - 1) * percentage));
  });

  return (
    <div
      class={`synced-line ${props.status}`}
      onClick={() => clickLine(props.line)}
    >
      <div class="description ytmusic-description-shelf-renderer" dir="auto">
        <yt-formatted-string
          text={{
            runs: [
              {
                text: config()?.showTimeCodes ? `[${props.line.time}] ` : '',
              },
            ],
          }}
        />

        <div class="text-lyrics">
          <span>
            <span>
              <Show
                fallback={
                  <yt-formatted-string
                    text={{ runs: [{ text: states()[0] }] }}
                  />
                }
                when={states().length > 1}
              >
                <yt-formatted-string
                  text={{
                    runs: [
                      {
                        text: states().at(
                          props.status === 'current' ? index() : -1,
                        )!,
                      },
                    ],
                  }}
                />
              </Show>
            </span>
          </span>
        </div>
      </div>
    </div>
  );
};

const convertText = (text: string) => {
  const mode = config()?.convertChineseCharacter;
  return mode && mode !== 'disabled'
    ? convertChineseCharacter(text, mode)
    : text;
};

export const SyncedLine = (props: SyncedLineProps) => {
  const text = createMemo(() => convertText(props.line.text).trim());
  const furigana = createFurigana(text);
  const timedWords = () =>
    config()?.wordByWord && props.line.words?.length ? props.line.words : null;

  const [romanization, setRomanization] = createSignal('');
  createEffect(() => {
    const input = canonicalize(text());
    if (!config()?.romanization) return;

    romanize(input, isJapaneseSong()).then((result) => {
      setRomanization(canonicalize(result));
    });
  });

  return (
    <Show fallback={<EmptyLine {...props} />} when={text()}>
      <div
        class={`synced-line ${props.status}`}
        onClick={() => clickLine(props.line)}
      >
        <div class="description ytmusic-description-shelf-renderer" dir="auto">
          <yt-formatted-string
            text={{
              runs: [
                {
                  text: config()?.showTimeCodes ? `[${props.line.time}] ` : '',
                },
              ],
            }}
          />

          <div
            class="text-lyrics"
            ref={(div: HTMLDivElement) => {
              // TODO: Investigate the animation, even though the duration is properly set, all lines have the same animation duration
              div.style.setProperty(
                '--lyrics-duration',
                `${props.line.duration / 1000}s`,
                'important',
              );
            }}
            style={{ 'display': 'flex', 'flex-direction': 'column' }}
          >
            <span>
              <Switch
                fallback={
                  <For each={text().split(' ')}>
                    {(word, index) => {
                      return (
                        <span
                          style={{
                            'transition-delay': `${index() * 0.05}s`,
                            'animation-delay': `${index() * 0.05}s`,
                          }}
                        >
                          <yt-formatted-string
                            text={{
                              runs: [{ text: `${word} ` }],
                            }}
                          />
                        </span>
                      );
                    }}
                  </For>
                }
              >
                <Match when={furigana()}>
                  {(pieces) => (
                    <span lang="ja">
                      <Furigana pieces={pieces()} />
                    </span>
                  )}
                </Match>
                <Match when={timedWords()}>
                  {(words) => (
                    <For each={words()}>
                      {(word) => (
                        <span
                          class="timed-word"
                          classList={{
                            sung:
                              props.status === 'current' &&
                              currentTime() >= word.timeInMs,
                          }}
                        >
                          {convertText(word.word)}
                        </span>
                      )}
                    </For>
                  )}
                </Match>
              </Switch>
            </span>

            <Show
              when={
                config()?.romanization &&
                simplifyUnicode(text()) !== simplifyUnicode(romanization())
              }
            >
              <span class="romaji">
                <For each={romanization().split(' ')}>
                  {(word, index) => {
                    return (
                      <span
                        style={{
                          'transition-delay': `${index() * 0.05}s`,
                          'animation-delay': `${index() * 0.05}s`,
                        }}
                      >
                        <yt-formatted-string
                          text={{
                            runs: [{ text: `${word} ` }],
                          }}
                        />
                      </span>
                    );
                  }}
                </For>
              </span>
            </Show>

            <Show when={translationOf(props.line.text)}>
              {(translation) => (
                <span class="translation" dir="auto">
                  <span>{translation()}</span>
                </span>
              )}
            </Show>
          </div>
        </div>
      </div>
    </Show>
  );
};
