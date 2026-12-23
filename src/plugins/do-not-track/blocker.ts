import fs, { promises } from 'node:fs';
import path from 'node:path';

import { ElectronBlocker } from '@ghostery/adblocker-electron';
import { app, net } from 'electron';

const UBLOCK =
  'https://raw.githubusercontent.com/ghostery/adblocker/master/packages/adblocker/assets/ublock-origin';

const defaultLists = () => [
  'https://raw.githubusercontent.com/kbinani/adblock-youtube-ads/master/signed.txt',
  `${UBLOCK}/filters.txt`,
  `${UBLOCK}/quick-fixes.txt`,
  `${UBLOCK}/unbreak.txt`,
  // uBlock Origin starts a new list every year
  ...Array.from(
    { length: new Date().getFullYear() - 2019 },
    (_, index) => `${UBLOCK}/filters-${2020 + index}.txt`,
  ),
  'https://secure.fanboy.co.nz/fanboy-annoyance_ubo.txt',
];

const MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;
// The page doesn't load before the lists are there
const DOWNLOAD_TIMEOUT_MS = 15_000;

let blocker: ElectronBlocker | undefined;
let loading: Promise<ElectronBlocker | undefined> | undefined;
let wanted = false;

// The library can only disconnect by removing every request listener of the
// session, the app's own included. So it stays connected and gets switched off.
const applyWanted = () => {
  if (blocker) {
    Object.assign(blocker.config, {
      loadNetworkFilters: wanted,
      loadCosmeticFilters: wanted,
    });
  }
};

const readRecent = async (file: string) => {
  const { mtimeMs } = await promises.stat(file);
  if (Date.now() - mtimeMs > MAX_AGE_MS) throw new Error('Too old');
  return promises.readFile(file);
};

const load = async (
  session: Electron.Session,
  cache: boolean,
  additionalBlockLists: string[],
  disableDefaultLists: boolean | unknown[],
) => {
  // Only use cache if no additional blocklists are passed
  const cacheDirectory = path.join(app.getPath('userData'), 'tb_cache');
  if (!fs.existsSync(cacheDirectory)) {
    fs.mkdirSync(cacheDirectory);
  }
  const cachingOptions =
    cache && additionalBlockLists.length === 0
      ? {
          path: path.join(cacheDirectory, 'tb-engine.bin'),
          read: readRecent,
          write: promises.writeFile,
        }
      : undefined;
  const lists = [
    ...((disableDefaultLists && !Array.isArray(disableDefaultLists)) ||
    (Array.isArray(disableDefaultLists) && disableDefaultLists.length > 0)
      ? []
      : defaultLists()),
    ...additionalBlockLists,
  ];

  const signal = AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS);
  const download = async (url: string) => {
    const response = await net.fetch(url, { signal });
    // A list that no longer exists must not take the others with it
    if (response.status === 404) return new Response('');
    if (!response.ok) throw new Error(`${response.status}: ${url}`);
    return response;
  };

  try {
    const engine = await ElectronBlocker.fromLists(
      download,
      lists,
      { enableCompression: true },
      cachingOptions,
    ).catch(async (error) => {
      if (!cachingOptions) throw error;
      console.error('Using the saved blocklists', error);
      return ElectronBlocker.deserialize(
        await promises.readFile(cachingOptions.path),
      );
    });
    engine.enableBlockingInSession(session);
    return engine;
  } catch (error) {
    console.error('Error loading blocker engine', error);
    return undefined;
  }
};

export const loadTrackerBlockerEngine = async (
  session: Electron.Session,
  cache: boolean = true,
  additionalBlockLists: string[] = [],
  disableDefaultLists: boolean | unknown[] = false,
) => {
  wanted = true;
  loading ??= load(session, cache, additionalBlockLists, disableDefaultLists);
  blocker = await loading;
  if (!blocker) loading = undefined;
  applyWanted();
};

export const unloadTrackerBlockerEngine = () => {
  wanted = false;
  applyWanted();
};
