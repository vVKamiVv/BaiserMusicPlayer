import PausedTrayIconWhite from '@assets/tray-paused-white.png?asset&asarUnpack';
import PausedTrayIcon from '@assets/tray-paused.png?asset&asarUnpack';
import TrayIconWhite from '@assets/tray-white.png?asset&asarUnpack';
import TrayIcon from '@assets/tray.png?asset&asarUnpack';
import { Menu, nativeImage, screen, Tray } from 'electron';
import is from 'electron-is';

import { APPLICATION_NAME, t } from '@/i18n';

import * as config from './config';
import { restart } from './providers/app-controls';
import { getSongControls } from './providers/song-controls';
import {
  getSongInfo,
  registerCallback,
  type SongInfoCallback,
  SongInfoEvent,
} from './providers/song-info';
import { openQuickMenu, openSettings } from './settings/window';

import type { MenuTemplate } from './menu';

// Prevent tray being garbage collected
let tray: Electron.Tray | undefined;
let stopFollowing: (() => void) | undefined;
// What plugins want a click to do. They start before the tray is there.
let onClick: (() => boolean) | undefined;
let onDoubleClick: TrayEvent | undefined;

type TrayEvent = (
  event: Electron.KeyboardEvent,
  bounds: Electron.Rectangle,
) => void;

/** `fn` returns false when it did nothing, so that the usual click follows */
export const setTrayOnClick = (fn: () => boolean) => {
  onClick = fn;
};

// Won't do anything on macOS since its disabled
export const setTrayOnDoubleClick = (fn: TrayEvent) => {
  onDoubleClick = fn;
};

export const hasTray = () => !!tray;

/** Shows the icon, or removes it after its option was switched off */
export const setUpTray = (app: Electron.App, win: Electron.BrowserWindow) => {
  stopFollowing?.();
  stopFollowing = undefined;
  tray?.destroy();
  tray = undefined;
  if (!config.get('options.tray')) return;

  const showWindow = () => {
    win.show();
    if (win.isMinimized()) win.restore();
    if (config.get('window-maximized')) win.maximize();
    app.dock?.show();
  };
  const hideWindow = () => {
    win.hide();
    app.dock?.hide();
  };

  const { playPause, next, previous, like, dislike } = getSongControls(win);

  const pixelRatio = is.windows()
    ? screen.getPrimaryDisplay().scaleFactor || 1
    : 1;

  const defaultTrayIcon = nativeImage
    .createFromPath(is.macOS() ? TrayIconWhite : TrayIcon)
    .resize({
      width: 16 * pixelRatio,
      height: 16 * pixelRatio,
    });
  const pausedTrayIcon = nativeImage
    .createFromPath(is.macOS() ? PausedTrayIconWhite : PausedTrayIcon)
    .resize({
      width: 16 * pixelRatio,
      height: 16 * pixelRatio,
    });

  tray = new Tray(defaultTrayIcon);

  tray.setToolTip(
    t('main.tray.tooltip.default', {
      applicationName: APPLICATION_NAME,
    }),
  );

  // MacOS only
  tray.setIgnoreDoubleClickEvents(true);

  tray.on('double-click', (event, bounds) => onDoubleClick?.(event, bounds));
  tray.on('click', () => {
    if (config.get('options.trayClickPlayPause')) {
      playPause();
    } else if (onClick?.()) {
      // A plugin did something
    } else if (win.isVisible()) {
      hideWindow();
    } else {
      showWindow();
    }
  });

  const template: MenuTemplate = [
    {
      label: t('main.tray.play-pause'),
      click() {
        playPause();
      },
    },
    {
      label: t('main.tray.next'),
      click() {
        next();
      },
    },
    {
      label: t('main.tray.previous'),
      click() {
        previous();
      },
    },
    { type: 'separator' },
    {
      label: t('main.tray.like'),
      click: like,
    },
    {
      label: t('main.tray.dislike'),
      click: dislike,
    },
    { type: 'separator' },
    {
      label: t('main.tray.show'),
      click: showWindow,
    },
    {
      label: t('main.settings.quick-menu.title'),
      click: () =>
        openQuickMenu({ ...screen.getCursorScreenPoint(), upwards: true }),
    },
    {
      label: t('main.menu.options.submenu.settings'),
      click: () => openSettings(),
    },
    { type: 'separator' },
    {
      label: t('main.tray.restart'),
      click: restart,
    },
    { type: 'separator' },
    {
      label: t('main.tray.quit'),
      role: 'quit',
    },
  ];

  const trayMenu = Menu.buildFromTemplate(template);
  tray.setContextMenu(trayMenu);

  const onMinimize = () => {
    if (config.get('options.minimizeToTray')) hideWindow();
  };
  win.on('minimize', onMinimize);

  const showSong: SongInfoCallback = (songInfo, event) => {
    if (event === SongInfoEvent.TimeChanged) return;

    if (tray) {
      if (typeof songInfo.isPaused === 'undefined') {
        tray.setImage(defaultTrayIcon);
        return;
      }

      tray.setToolTip(
        t('main.tray.tooltip.with-song-info', {
          artist: songInfo.artist,
          title: songInfo.title,
          applicationName: APPLICATION_NAME,
        }),
      );

      tray.setImage(songInfo.isPaused ? pausedTrayIcon : defaultTrayIcon);
    }
  };
  const unregister = registerCallback(showSong);
  // The option can be switched on while a song plays
  const current = getSongInfo();
  if (current) showSong(current, SongInfoEvent.PlayOrPaused);

  stopFollowing = () => {
    win.off('minimize', onMinimize);
    unregister();
  };
};
