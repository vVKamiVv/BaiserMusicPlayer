import fs from 'node:fs';
import path from 'node:path';

import { app, BrowserWindow, dialog, screen } from 'electron';
import is from 'electron-is';

import * as config from '@/config';
import { t } from '@/i18n';
import { setupThemes } from '@/themes';

import { isVideoId } from './play';
import { deleteAllPlays, getPlays } from './recorder';
import { periods, summarize, toCsv, type Period } from './stats';

export type StatsState = {
  language: string;
  title: string;
  /** Nothing to export or delete */
  isEmpty: boolean;
  texts: Record<'delete' | 'empty' | 'export' | 'privacy', string>;
  periods: { id: Period; name: string }[];
  tiles: { name: string; value: string }[];
  chart: {
    name: string;
    bars: { seconds: number; label: string; name: string; value: string }[];
  };
  songs: {
    name: string;
    list: {
      videoId: string;
      title: string;
      artist: string;
      cover?: string;
      detail: string;
      play: string;
    }[];
  };
  artists: { name: string; list: { artist: string; detail: string }[] };
};

let statsWindow: BrowserWindow | undefined;

const getState = async (period: Period): Promise<StatsState> => {
  const all = await getPlays();
  const { unit, seconds, plays, daysInARow, bars, songs, artists } = summarize(
    all,
    period,
    Date.now(),
  );
  const language = config.get('options.language') ?? 'en';

  const number = new Intl.NumberFormat(language);
  const [hours, minutes] = ['hour', 'minute'].map(
    (name) =>
      new Intl.NumberFormat(language, {
        style: 'unit',
        unit: name,
        unitDisplay: 'long',
        maximumFractionDigits: name === 'hour' ? 1 : 0,
      }),
  );
  const toTime = (seconds: number) =>
    seconds < 3600
      ? minutes.format(seconds / 60)
      : hours.format(seconds / 3600);
  const toDetail = (item: { plays: number; seconds: number }) =>
    `${t('plugins.listening-stats.window.plays', { count: item.plays })} · ${toTime(item.seconds)}`;
  const short = new Intl.DateTimeFormat(
    language,
    unit === 'day'
      ? { day: 'numeric', month: 'short' }
      : { month: 'short', year: '2-digit' },
  );
  const long = new Intl.DateTimeFormat(
    language,
    unit === 'day' ? { dateStyle: 'full' } : { month: 'long', year: 'numeric' },
  );

  return {
    language,
    title: t('plugins.listening-stats.name'),
    isEmpty: !all.length,
    texts: {
      delete: t('plugins.listening-stats.window.delete'),
      empty: t('plugins.listening-stats.window.empty'),
      export: t('plugins.listening-stats.window.export'),
      privacy: t('plugins.listening-stats.window.privacy'),
    },
    periods: periods.map((id) => ({
      id,
      name: t(`plugins.listening-stats.window.periods.${id}`),
    })),
    tiles: [
      {
        name: t('plugins.listening-stats.window.tiles.time'),
        value: toTime(seconds),
      },
      {
        name: t('plugins.listening-stats.window.tiles.plays'),
        value: number.format(plays),
      },
      {
        name: t('plugins.listening-stats.window.tiles.days-in-a-row'),
        value: number.format(daysInARow),
      },
    ],
    chart: {
      name: t(`plugins.listening-stats.window.time-per-${unit}`),
      bars: bars.map(({ start, seconds }) => ({
        seconds,
        label: short.format(start),
        name: long.format(start),
        value: toTime(seconds),
      })),
    },
    songs: {
      name: t('plugins.listening-stats.window.top-songs'),
      list: songs.map((song) => ({
        videoId: song.videoId,
        title: song.title,
        artist: song.artist,
        // Google sends covers in any size
        cover: song.cover?.replace(/=w\d+-h\d+/, '=w96-h96'),
        detail: toDetail(song),
        play: t('plugins.listening-stats.window.play', {
          title: song.title,
          artist: song.artist,
        }),
      })),
    },
    artists: {
      name: t('plugins.listening-stats.window.top-artists'),
      list: artists.map((item) => ({
        artist: item.artist,
        detail: toDetail(item),
      })),
    },
  };
};

const exportPlays = async (win: BrowserWindow) => {
  const { filePath } = await dialog.showSaveDialog(win, {
    defaultPath: path.join(app.getPath('documents'), 'Listening stats.csv'),
    filters: [{ name: 'CSV', extensions: ['csv'] }],
  });
  if (!filePath) return;
  try {
    await fs.promises.writeFile(filePath, toCsv(await getPlays()));
  } catch (error) {
    dialog.showErrorBox(
      t('plugins.listening-stats.window.export'),
      String(error),
    );
  }
};

const deleteAfterQuestion = async (win: BrowserWindow) => {
  const { response } = await dialog.showMessageBox(win, {
    type: 'warning',
    title: t('plugins.listening-stats.name'),
    message: t('plugins.listening-stats.window.question.message'),
    detail: t('plugins.listening-stats.window.question.detail'),
    buttons: [
      t('plugins.listening-stats.window.question.cancel'),
      t('plugins.listening-stats.window.delete'),
    ],
    defaultId: 0,
    cancelId: 0,
    noLink: true,
  });
  if (response !== 1) return;
  try {
    deleteAllPlays();
  } catch (error) {
    dialog.showErrorBox(
      t('plugins.listening-stats.window.delete'),
      String(error),
    );
  }
  updateStats();
};

/** Tells the window to ask for the stats again */
export const updateStats = () => {
  if (!statsWindow || statsWindow.webContents.isDestroyed()) return;
  statsWindow.webContents.send('listening-stats:changed');
};

export const closeStats = () => statsWindow?.destroy();

export const openStats = (mainWindow: BrowserWindow) => {
  if (statsWindow) {
    if (statsWindow.isMinimized()) statsWindow.restore();
    statsWindow.show();
    statsWindow.focus();
    return;
  }

  // In the middle of the screen that BMP is on
  const area = screen.getDisplayMatching(mainWindow.getNormalBounds()).workArea;
  const width = Math.min(860, area.width);
  const height = Math.min(720, area.height);

  const win = new BrowserWindow({
    // Stays in front of it, also when that one is always on top
    parent: mainWindow,
    width,
    height,
    x: Math.round(area.x + (area.width - width) / 2),
    y: Math.round(area.y + (area.height - height) / 2),
    minWidth: 460,
    minHeight: 400,
    title: t('plugins.listening-stats.name'),
    backgroundColor: '#121212',
    show: false,
    fullscreenable: false,
    ...(!is.linux() && {
      titleBarStyle: 'hidden',
      titleBarOverlay: { color: '#0000', symbolColor: '#fff', height: 40 },
    }),
    webPreferences: {
      contextIsolation: true,
      preload: path.join(__dirname, '..', 'preload', 'listening-stats.cjs'),
      sandbox: true,
    },
  });
  statsWindow = win;
  win.removeMenu();

  // Only this window can send these messages, YouTube's page can't
  const { ipc } = win.webContents;
  ipc.handle('listening-stats:get', (_, period: Period) =>
    getState(periods.includes(period) ? period : 'week'),
  );
  ipc.on('listening-stats:play', (_, videoId: unknown) => {
    if (isVideoId(videoId) && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('listening-stats:play', videoId);
    }
  });
  ipc.on('listening-stats:export', () => exportPlays(win));
  ipc.on('listening-stats:delete', () => deleteAfterQuestion(win));

  win.webContents.on('will-navigate', (event) => event.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => {
    statsWindow = undefined;
  });

  setupThemes(win, false);

  // The preload script fills the page. Nothing else may run in it. The fonts
  // are for themes, the pictures are covers.
  const html =
    '<!DOCTYPE html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; font-src https://fonts.gstatic.com; img-src https://*.googleusercontent.com https://*.ggpht.com https://*.ytimg.com"></head><body></body></html>';
  win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
};
