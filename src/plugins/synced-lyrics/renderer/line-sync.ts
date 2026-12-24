import { createSignal } from 'solid-js';

import { getSongInfo } from '@/providers/song-info-front';

import { _ytAPI } from './index';
import { lyricsStore, setLyricsResult } from './store';

import { setLyricsChoice } from '../lyrics-choice';
import { ProviderNames } from '../providers';
import { fitTiming, type HeardLine, retimeLines } from '../timing';

import type { LineLyrics } from '../types';

// People click a moment after they hear the line
const REACTION_MS = 200;

/** While on, a click on a line says that it is being sung right now */
export const [isSyncing, setIsSyncing] = createSignal(false);

let heard: HeardLine[] = [];

export const toggleSyncing = () => {
  heard = [];
  setIsSyncing((syncing) => !syncing);
};

export const clickLine = (line: LineLyrics) => {
  if (!isSyncing()) {
    _ytAPI?.seekTo(Math.max(0, line.timeInMs + 10) / 1000);
    return;
  }

  const { videoId } = getSongInfo();
  const state = lyricsStore.lyrics[ProviderNames.LRCLib];
  const { data } = state;
  if (!_ytAPI || !data?.lines || !data.entry) return;

  const { id, timing: old } = data.entry;
  const time = (line.timeInMs - old.start) / old.rate;
  const heardAt = _ytAPI.getCurrentTime() * 1000 - REACTION_MS;
  // Clicking the same line again corrects it
  heard = heard.filter((other) => Math.abs(other.time - time) > 1);
  heard.push({ time, heardAt });

  const timing = fitTiming(heard, old.rate);
  setLyricsChoice(videoId, { id, timing });
  setLyricsResult(ProviderNames.LRCLib, videoId, {
    ...state,
    data: {
      ...data,
      lines: retimeLines(data.lines, old, timing),
      entry: { id, timing },
      chosen: true,
    },
  });
};
