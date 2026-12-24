import {
  createEffect,
  createMemo,
  createSignal,
  For,
  onCleanup,
  Show,
} from 'solid-js';

import { config } from '../renderer';
import { isJapaneseSong } from '../store';
import { hasFurigana, toFurigana } from '../utils';

import type { RubyPiece } from '../../furigana';

/** The line with the kana for its kanji, once the dictionary is loaded */
export const createFurigana = (text: () => string) => {
  const [pieces, setPieces] = createSignal<RubyPiece[] | null>(null);
  const japanese = createMemo(() =>
    config()?.furigana && hasFurigana(text(), isJapaneseSong()) ? text() : '',
  );

  createEffect(() => {
    setPieces(null);
    if (!japanese()) return;

    let outdated = false;
    onCleanup(() => (outdated = true));
    toFurigana(japanese())
      .then((result) => {
        if (!outdated) setPieces(result);
      })
      .catch((error: Error) => {
        console.warn('[synced-lyrics] No furigana:', error);
      });
  });

  return pieces;
};

export const Furigana = (props: { pieces: RubyPiece[] }) => (
  <For each={props.pieces}>
    {(piece) => (
      <Show fallback={piece.text} when={piece.kana}>
        <ruby>
          {piece.text}
          <rp>(</rp>
          <rt>{piece.kana}</rt>
          <rp>)</rp>
        </ruby>
      </Show>
    )}
  </For>
);
