import path from 'node:path';

import { BrowserWindow, ipcMain, Menu, screen } from 'electron';
import is from 'electron-is';
import { deepEqual } from 'fast-equals';
import { satisfies } from 'semver';
import { allPlugins } from 'virtual:plugins';

import * as config from '@/config';
import { APPLICATION_NAME, t } from '@/i18n';
import { restart } from '@/providers/app-controls';
import { setupThemes } from '@/themes';

import { groupIds, groupOf, type GroupId } from './groups';
import {
  findEntry,
  findPinned,
  findRow,
  toRows,
  type Pin,
  type Row,
} from './rows';

import packageJson from '../../package.json';

export type PageId = GroupId | 'general' | 'quick';

export type PluginState = {
  id: string;
  group: GroupId;
  name: string;
  description: string;
  enabled: boolean;
  pinned: boolean;
  isNew: boolean;
  restartNeeded: boolean;
  rows: Row[];
};

export type SettingsState = {
  language: string;
  texts: Record<
    | 'edit'
    | 'new'
    | 'nothing-found'
    | 'nothing-pinned'
    | 'options'
    | 'pin'
    | 'quick'
    | 'quick-hint'
    | 'restart-now'
    | 'restart-tag'
    | 'search'
    | 'title',
    string
  >;
  pages: { id: PageId; name: string }[];
  /** The rows in the quick menu */
  quick: Row[];
  general: Row[];
  plugins: PluginState[];
  /** Empty when nothing waits for a restart */
  restartText: string;
};

const QUICK_WIDTH = 340;

let mainWindow: BrowserWindow | undefined;
let settingsWindow: BrowserWindow | undefined;
let quickWindow: BrowserWindow | undefined;
let quickClosedAt = 0;
/** Which plugins were on when BMP started */
let onAtStart: Record<string, boolean> = {};

/** Options that are only read when BMP starts, with their names in the menu */
const tweak = 'main.menu.options.submenu.visual-tweaks.submenu';
const advanced = 'main.menu.options.submenu.advanced-options.submenu';
const restartOptions = {
  removeUpgradeButton: `${tweak}.remove-upgrade-button`,
  customWindowTitle: `${tweak}.custom-window-title.label`,
  likeButtons: `${tweak}.like-buttons.label`,
  swapLikeButtonsOrder: `${tweak}.like-buttons.swap`,
  proxy: `${advanced}.set-proxy.label`,
  overrideUserAgent: `${advanced}.override-user-agent`,
  disableHardwareAcceleration: `${advanced}.disable-hardware-acceleration`,
};
type RestartOption = keyof typeof restartOptions;
const readRestartOptions = () => {
  const options = config.get('options');
  return Object.fromEntries(
    Object.keys(restartOptions).map((key) => [
      key,
      options[key as RestartOption] || '',
    ]),
  );
};
let optionsAtStart: ReturnType<typeof readRestartOptions> = {};

/** The names of the changed options that wait for a restart, by their key */
export const waitingOptions = () =>
  new Map(
    Object.entries(readRestartOptions())
      .filter(([key, value]) => value !== optionsAtStart[key])
      .map(([key]) => [key, t(restartOptions[key as RestartOption])]),
  );

const windows = new Set<BrowserWindow>();
const openWindows = () =>
  [...windows]
    // One that is closing loses its page shortly before it is gone itself
    .filter(({ webContents }) => !webContents.isDestroyed());

const submenuOf = (id: string) =>
  Menu.getApplicationMenu()?.getMenuItemById(id)?.submenu?.items ?? [];

const getPins = (): Pin[] =>
  config.get('options.quickMenu') ?? config.defaultConfig.options.quickMenu;

/** Every setting, and which of them are pinned */
const collect = async () => {
  const plugins = await Promise.all(
    Object.entries(await allPlugins()).map(
      async ([id, plugin]): Promise<PluginState> => ({
        id,
        group: groupOf(id),
        name: plugin.name?.() ?? id,
        description: plugin.description?.() ?? '',
        enabled: await config.plugins.isEnabled(id),
        pinned: false,
        isNew:
          !!plugin.addedVersion &&
          satisfies(packageJson.version, plugin.addedVersion),
        restartNeeded: !!plugin.restartNeeded,
        // The first entry switches the plugin itself
        rows: toRows(submenuOf(`plugin:${id}`), id).slice(1),
      }),
    ),
  );
  plugins.sort((a, b) => a.name.localeCompare(b.name));
  const general = toRows(submenuOf('options'));

  // The options of a plugin that is off have no menu, so their pins stay out of sight
  const pinned = getPins().flatMap((pin): { pin: Pin; row: Row }[] => {
    const plugin = plugins.find(({ id }) => id === pin.plugin);
    if (pin.plugin && !plugin) return [];
    if (plugin && !pin.path.length) {
      if (plugin.pinned) return [];
      plugin.pinned = true;
      const row: Row = {
        type: 'switch',
        plugin: plugin.id,
        path: [],
        names: [],
        label: plugin.name,
        hint: '',
        disabled: false,
        checked: plugin.enabled,
        pinned: true,
      };
      return [{ pin, row }];
    }

    const found = findPinned(plugin?.rows ?? general, pin);
    if (!found || found.pinned) return [];
    found.pinned = true;
    const row = {
      ...found,
      label: found.names.at(-1) ?? '',
      hint: [plugin?.name, ...found.names.slice(0, -1)]
        .filter(Boolean)
        .join(' › '),
    };
    return [{ pin, row }];
  });

  return { plugins, general, pinned };
};

const togglePin = async (plugin: string | null, at: number[]) => {
  const { plugins, general, pinned } = await collect();
  const known = pinned.find(
    ({ row }) => row.plugin === plugin && deepEqual(row.path, at),
  );
  const rows = plugin ? plugins.find(({ id }) => id === plugin)?.rows : general;
  const names = at.length ? findRow(rows ?? [], at)?.names : [];

  if (known) {
    config.set(
      'options.quickMenu',
      getPins().filter((pin) => !deepEqual(pin, known.pin)),
    );
  } else if (names) {
    config.set('options.quickMenu', [
      ...getPins(),
      { plugin, path: at, names },
    ]);
  }
};

const getState = async (): Promise<SettingsState> => {
  const { plugins, general, pinned } = await collect();
  const waiting = [
    ...waitingOptions().values(),
    ...plugins
      .filter(
        ({ id, enabled, restartNeeded }) =>
          restartNeeded && enabled !== onAtStart[id],
      )
      .map(({ name }) => name),
  ];

  return {
    language: config.get('options.language') ?? 'en',
    texts: {
      'edit': t('main.settings.quick-menu.edit'),
      'new': t('main.menu.plugins.new'),
      'nothing-found': t('main.settings.nothing-found'),
      'nothing-pinned': t('main.settings.quick-menu.empty'),
      'options': t('main.menu.options.label'),
      'pin': t('main.settings.quick-menu.pin'),
      'quick': t('main.settings.quick-menu.title'),
      'quick-hint': t('main.settings.quick-menu.hint', {
        shortcut: is.macOS() ? 'Cmd+.' : 'Ctrl+.',
      }),
      'restart-now': t('main.dialog.need-to-restart.buttons.restart-now'),
      'restart-tag': t('main.settings.restart-tag'),
      'search': t('main.settings.search'),
      'title': t('main.settings.title'),
    },
    pages: [
      { id: 'general', name: t('main.settings.general') },
      { id: 'quick', name: t('main.settings.quick-menu.title') },
      ...groupIds.map((id) => ({
        id,
        name: t(`main.settings.groups.${id}`),
      })),
    ],
    quick: pinned.map(({ row }) => row),
    general,
    plugins,
    restartText: waiting.length
      ? t('main.settings.restart', {
          applicationName: APPLICATION_NAME,
          plugins: waiting.join(', '),
        })
      : '',
  };
};

/** Shows the menu as it is now */
export const updateSettings = async () => {
  if (!openWindows().length) return;
  const state = await getState();
  for (const win of openWindows()) {
    win.webContents.send('settings:state', state);
  }
};

export const isSettingsFocused = () =>
  [settingsWindow, quickWindow].some((win) => win?.isFocused());

export const webPreferencesFor = (page: string): Electron.WebPreferences => ({
  additionalArguments: [`--page=${page}`],
  contextIsolation: true,
  preload: path.join(__dirname, '..', 'preload', 'settings.cjs'),
  sandbox: true,
});

export const loadPage = (webContents: Electron.WebContents) => {
  webContents.on('will-navigate', (event) => event.preventDefault());
  webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  setupThemes({ webContents }, false);

  // The preload script fills the page. Nothing else may run in it. The fonts are for themes.
  const html =
    '<!DOCTYPE html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; font-src https://fonts.gstatic.com"></head><body></body></html>';
  webContents.loadURL(
    `data:text/html;charset=utf-8,${encodeURIComponent(html)}`,
  );
};

/** A window with our page. Only it can send these messages, YouTube's page can't. */
export const createWindow = (
  options: Electron.BrowserWindowConstructorOptions,
  page: string,
) => {
  const win = new BrowserWindow({
    backgroundColor: '#121212',
    show: false,
    fullscreenable: false,
    ...options,
    webPreferences: webPreferencesFor(page),
  });
  win.removeMenu();
  windows.add(win);
  win.on('closed', () => windows.delete(win));

  const { ipc } = win.webContents;
  ipc.handle('settings:get', getState);
  ipc.on('settings:toggle', (_, id: string, on: boolean) => {
    if (on) config.plugins.enable(id);
    else config.plugins.disable(id);
  });
  ipc.on(
    'settings:press',
    (_, plugin: string | null, at: number[], names: string[]) => {
      const entry = findEntry(
        submenuOf(plugin ? `plugin:${plugin}` : 'options'),
        at,
        names,
      );
      // As if it was pressed in the menu of the main window
      (entry?.click as ((...args: unknown[]) => void) | undefined)?.(
        undefined,
        mainWindow,
        mainWindow?.webContents,
      );
      updateSettings();
    },
  );
  ipc.on('settings:pin', (_, plugin: string | null, at: number[]) =>
    togglePin(plugin, at),
  );
  ipc.on('settings:restart', restart);

  // An entry can change back by itself, such as after a cancelled question
  win.on('focus', updateSettings);
  loadPage(win.webContents);
  return win;
};

export const openSettings = (page: PageId = 'general') => {
  if (settingsWindow) {
    if (settingsWindow.isMinimized()) settingsWindow.restore();
    settingsWindow.show();
    settingsWindow.focus();
    if (page !== 'general') {
      settingsWindow.webContents.send('settings:page', page);
    }
    return;
  }
  if (!mainWindow) return;

  // In the middle of the screen that BMP is on
  const area = screen.getDisplayMatching(mainWindow.getNormalBounds()).workArea;
  const width = Math.min(940, area.width);
  const height = Math.min(700, area.height);

  const win = createWindow(
    {
      // Stays in front of it, also when that one is always on top
      parent: mainWindow,
      width,
      height,
      x: Math.round(area.x + (area.width - width) / 2),
      y: Math.round(area.y + (area.height - height) / 2),
      minWidth: 560,
      minHeight: 400,
      title: t('main.settings.title'),
      ...(!is.linux() && {
        titleBarStyle: 'hidden',
        // See-through, so a theme colours it too
        titleBarOverlay: { color: '#0000', symbolColor: '#fff', height: 40 },
      }),
    },
    page,
  );
  settingsWindow = win;
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => {
    settingsWindow = undefined;
  });
};

/** Its right edge, and its upper edge (or its lower one, if it opens upwards) */
type Corner = Electron.Point & { upwards?: boolean };

export const openQuickMenu = (corner?: Corner) => {
  if (quickWindow) {
    quickWindow.close();
    return;
  }
  // A click on its button has just closed it
  if (!mainWindow || Date.now() - quickClosedAt < 300) return;

  const content = mainWindow.getContentBounds();
  const { x, y, upwards } = corner ?? {
    x: content.x + content.width - 16,
    y: content.y + 64,
  };
  const area = screen.getDisplayNearestPoint({ x, y }).workArea;

  const win = createWindow(
    {
      width: QUICK_WIDTH,
      height: 200,
      title: t('main.settings.quick-menu.title'),
      frame: false,
      resizable: false,
      minimizable: false,
      maximizable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
    },
    'popup',
  );
  quickWindow = win;

  // As high as its content
  win.webContents.ipc.on('settings:height', (_, wanted: number) => {
    const height = Math.min(Math.max(Math.ceil(wanted), 60), area.height);
    const between = (value: number, start: number, end: number) =>
      Math.round(Math.max(start, Math.min(value, end)));
    win.setBounds({
      x: between(x - QUICK_WIDTH, area.x, area.x + area.width - QUICK_WIDTH),
      y: between(
        upwards ? y - height : y,
        area.y,
        area.y + area.height - height,
      ),
      width: QUICK_WIDTH,
      height,
    });
    if (!win.isVisible()) win.show();
  });
  win.webContents.ipc.on('settings:edit', () => {
    openSettings('quick');
    win.close();
  });
  win.on('blur', () => win.close());
  win.on('closed', () => {
    quickWindow = undefined;
    quickClosedAt = Date.now();
  });
};

export const setupSettings = async (
  win: BrowserWindow,
  rebuildMenu: () => void,
) => {
  let timer: NodeJS.Timeout | undefined;
  mainWindow = win;
  win.on('closed', () => {
    clearTimeout(timer);
    mainWindow = undefined;
    // BMP only ends when its last window is gone
    for (const other of openWindows()) other.destroy();
  });

  // The button in YouTube's page says where it is
  ipcMain.on('peard:quick-menu', (_, right: number, bottom: number) => {
    const content = win.getContentBounds();
    const zoom = win.webContents.getZoomFactor();
    const inside = (value: number, size: number) =>
      Math.round(Math.max(0, Math.min((Number(value) || 0) * zoom, size)));
    openQuickMenu({
      x: content.x + inside(right, content.width),
      y: content.y + inside(bottom, content.height) + 8,
    });
  });

  // Many entries only change when the menu is made again
  config.watch((now, before) => {
    if (
      !openWindows().length ||
      (deepEqual(now?.plugins, before?.plugins) &&
        deepEqual(now?.options, before?.options))
    ) {
      return;
    }
    clearTimeout(timer);
    timer = setTimeout(rebuildMenu, 50);
  });

  optionsAtStart = readRestartOptions();
  const ids = Object.keys(await allPlugins());
  onAtStart = Object.fromEntries(
    await Promise.all(
      ids.map(async (id) => [id, await config.plugins.isEnabled(id)] as const),
    ),
  );
};
