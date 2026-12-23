import { readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { app } from 'electron';

import { createBackend, LoggerPrefix } from '@/utils';

import { findAiArtist, readList, type AiArtists } from './list';

import type { SkipAiMusicPluginConfig } from './index';

const LIST_URL = 'https://zoundhub.com/data/artists-all.json';
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export const state: {
  list: AiArtists;
  updatedAt?: Date;
  lastSkipped?: string;
  refreshMenu: () => void;
} = { list: new Map(), refreshMenu: () => {} };

const loadSaved = async (file: string) => {
  try {
    state.list = readList(await readFile(file, 'utf8'));
    state.updatedAt = (await stat(file)).mtime;
  } catch {
    // Not there yet, or broken: gets downloaded
  }
};

// shortcut: only when the plugin starts, use a timer if the list gets old in
// windows that stay open for days
const loadList = async () => {
  const file = path.join(app.getPath('userData'), 'ai-artists.json');
  await loadSaved(file);
  if (Date.now() - (state.updatedAt?.getTime() ?? 0) < ONE_DAY_MS) return;

  try {
    const response = await fetch(LIST_URL, {
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const text = await response.text();
    state.list = readList(text);
    state.updatedAt = new Date();
    await writeFile(file, text);
  } catch (error) {
    console.warn(LoggerPrefix, 'skip-ai-music: could not get the list', error);
  }
};

export const backend = createBackend<
  { config?: SkipAiMusicPluginConfig },
  SkipAiMusicPluginConfig
>({
  async start({ getConfig, ipc }) {
    this.config = await getConfig();

    ipc.handle('skip-ai-music:find', (names: unknown) => {
      if (!Array.isArray(names) || !this.config) return undefined;
      const { minScore, allowedArtists } = this.config;
      const name = findAiArtist(
        names.filter((it) => typeof it === 'string'),
        state.list,
        minScore,
        allowedArtists,
      );
      if (name) {
        state.lastSkipped = name;
        state.refreshMenu();
      }
      return name;
    });

    // Not awaited, the other plugins wait for this one to start
    loadList().then(() => state.refreshMenu());
  },
  onConfigChange(config) {
    this.config = config;
    state.refreshMenu();
  },
});
