import { createEffect, createSignal, onCleanup, runWithOwner } from 'solid-js';

import { reactiveOwner } from './reactive-root';
import { config } from './renderer';
import { lyricsStore } from './store';
import { romanize } from './utils';

import { areJapanese } from '../lyrics-language';
import { getMiniLyrics } from '../mini-lyrics';

import type { SyncedLyricsPluginConfig } from '../types';
import type { RendererContext } from '@/types/contexts';

export const sendLyricsToMiniPlayer = ({
  ipc,
}: RendererContext<SyncedLyricsPluginConfig>) => {
  const [visible, setVisible] = createSignal(false);
  ipc.on('mini-player:visible', setVisible);

  runWithOwner(reactiveOwner, () =>
    createEffect(() => {
      if (!visible()) return;

      const conf = config();
      const { state, lines } = getMiniLyrics(lyricsStore.lyrics, [
        conf?.preferredProvider,
        lyricsStore.provider,
      ]);

      ipc.send('synced-lyrics:mini-lyrics', { state, lines });
      if (!conf?.romanization || !lines.length) return;

      // Loading a dictionary can take a while, so this comes afterwards
      let outdated = false;
      const isJapanese = areJapanese(lines.map((line) => line.text));
      onCleanup(() => (outdated = true));
      Promise.all(
        lines.map(async (line) => {
          const romaji = await romanize(line.text, isJapanese).catch(
            () => line.text,
          );
          return romaji === line.text ? line : { ...line, romaji };
        }),
      ).then((romanized) => {
        if (outdated || romanized.every((line, i) => line === lines[i])) return;
        ipc.send('synced-lyrics:mini-lyrics', { state, lines: romanized });
      });
    }),
  );
};
