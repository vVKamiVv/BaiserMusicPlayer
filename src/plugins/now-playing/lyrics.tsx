import {
  createEffect,
  createMemo,
  createResource,
  For,
  onCleanup,
  onMount,
  Show,
} from 'solid-js';

import { areJapanese } from '@/plugins/synced-lyrics/lyrics-language';
import { config } from '@/plugins/synced-lyrics/renderer/renderer';
import { romanize } from '@/plugins/synced-lyrics/renderer/utils';

export type Line = { timeInMs: number; text: string };

const Romanized = (props: { text: string; isJapanese: boolean }) => {
  const [romanized] = createResource(
    () => ({ text: props.text, isJapanese: props.isJapanese }),
    ({ text, isJapanese }) => romanize(text, isJapanese).catch(() => text),
  );
  return (
    <Show when={romanized() !== props.text && romanized()}>
      {(text) => <small>{text()}</small>}
    </Show>
  );
};

export const Lyrics = (props: {
  lines: Line[];
  /** In seconds */
  time: number;
  onSeek: (seconds: number) => void;
}) => {
  let scroller!: HTMLDivElement;
  let list!: HTMLDivElement;

  const current = createMemo(() => {
    const now = props.time * 1000;
    return props.lines.filter(({ timeInMs }) => timeInMs <= now).length - 1;
  });

  const isJapanese = createMemo(() =>
    areJapanese(props.lines.map((line) => line.text)),
  );

  const center = (behavior: ScrollBehavior) => {
    const line = list.children[Math.max(0, current())] as
      | HTMLElement
      | undefined;
    if (!line) return;
    const above = (scroller.clientHeight - line.offsetHeight) / 2;
    scroller.scrollTo({ top: line.offsetTop - above, behavior });
  };

  createEffect((previous) => {
    const { lines } = props;
    current();
    const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    center(lines === previous && !isCalm ? 'smooth' : 'instant');
    return lines;
  });

  // Also when the window or the lines change their size
  const observer = new ResizeObserver(() => center('instant'));
  onMount(() => {
    observer.observe(scroller);
    observer.observe(list);
  });
  onCleanup(() => observer.disconnect());

  return (
    <div class="now-playing-lyrics" ref={(element) => (scroller = element)}>
      <div ref={(element) => (list = element)}>
        <For each={props.lines}>
          {(line, index) => (
            <button
              aria-current={index() === current()}
              dir="auto"
              // Just after its start, so that this line is the current one
              onClick={() => props.onSeek((line.timeInMs + 10) / 1000)}
              type="button"
            >
              {line.text.trim() || '♪'}
              <Show when={config()?.romanization}>
                <Romanized isJapanese={isJapanese()} text={line.text} />
              </Show>
            </button>
          )}
        </For>
      </div>
    </div>
  );
};
