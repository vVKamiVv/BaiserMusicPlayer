// The window that makes and changes themes. YouTube Music's page shows every
// change at once, until the window closes.
import path from 'node:path';

import { BrowserWindow, screen } from 'electron';
import is from 'electron-is';

import * as config from '@/config';
import { t } from '@/i18n';

import { openMadeTheme, previewTheme, saveMadeTheme, setupThemes } from '..';
import { cleanValues, isPicture, presets, type ThemeValues } from '../made';

const textIds = [
  'accent',
  'album-colors',
  'background',
  'blur',
  'cancel',
  'choose-picture',
  'colors',
  'dim',
  'font',
  'font-default',
  'font-invalid',
  'font-name',
  'font-other',
  'light',
  'name',
  'picture',
  'picture-failed',
  'preset-dark',
  'preset-nocturne',
  'quiet',
  'quiet-unreadable',
  'radius',
  'remove-picture',
  'rename-hint',
  'save',
  'shape',
  'start-from',
  'surface',
  'text',
  'text-unreadable',
] as const;

export type EditorState = {
  language: string;
  texts: Record<(typeof textIds)[number], string>;
  title: string;
  /** Empty for a new theme */
  name: string;
  values: ThemeValues;
  hasPicture: boolean;
  /** Album Color Theme changes the background */
  hasAlbumColors: boolean;
};

const WIDTH = 400;

let editor: BrowserWindow | undefined;

/** Opens a theme that was made here, or a new one */
export const openThemeEditor = (
  mainWindow: BrowserWindow,
  onThemesChanged: () => void,
  file?: string,
) => {
  if (editor) {
    // Not the other theme: that would drop what isn't saved yet
    if (editor.isMinimized()) editor.restore();
    editor.show();
    editor.focus();
    return;
  }

  const made = file ? openMadeTheme(file) : undefined;
  if (file && !made) {
    // Changed or deleted since the menu was made
    onThemesChanged();
    return;
  }
  const name = file ? path.parse(file).name : '';
  const title = name
    ? t('main.theme-editor.title-edit', { theme: name })
    : t('main.theme-editor.title-create');
  let values: ThemeValues = made?.values ?? presets.dark;
  let picture = made?.picture ?? '';

  // At the right edge of the screen, to leave a view of YouTube Music
  const area = screen.getDisplayMatching(mainWindow.getNormalBounds()).workArea;
  const height = Math.min(800, area.height);
  const win = new BrowserWindow({
    parent: mainWindow,
    width: WIDTH,
    height,
    x: area.x + Math.max(0, area.width - WIDTH - 16),
    y: Math.round(area.y + (area.height - height) / 2),
    minWidth: 340,
    minHeight: 400,
    backgroundColor: '#121212',
    show: false,
    fullscreenable: false,
    title,
    ...(!is.linux() && {
      titleBarStyle: 'hidden',
      titleBarOverlay: { color: '#0000', symbolColor: '#fff', height: 40 },
    }),
    webPreferences: {
      contextIsolation: true,
      preload: path.join(__dirname, '..', 'preload', 'theme-editor.cjs'),
      sandbox: true,
    },
  });
  editor = win;
  win.removeMenu();

  const { ipc } = win.webContents;
  ipc.handle('theme-editor:get', async (): Promise<EditorState> => ({
    language: config.get('options.language') ?? 'en',
    texts: Object.fromEntries(
      textIds.map((id) => [id, t(`main.theme-editor.${id}`)]),
    ) as EditorState['texts'],
    title,
    name,
    values,
    hasPicture: !!picture,
    hasAlbumColors: await config.plugins.isEnabled('album-color-theme'),
  }));
  ipc.on('theme-editor:values', (_, given: unknown) => {
    values = cleanValues(given);
    previewTheme(values, picture);
  });
  // By itself, since it is too large to come along with every change
  ipc.on('theme-editor:picture', (_, given: unknown) => {
    picture = isPicture(given) ? given : '';
    previewTheme(values, picture);
  });
  /** Answers with what went wrong */
  ipc.handle('theme-editor:save', (_, wanted: unknown) => {
    try {
      const problem = saveMadeTheme(String(wanted), values, picture, file);
      if (problem) return t(`main.theme-editor.${problem}`);
    } catch (error) {
      return String(error);
    }
    onThemesChanged();
    return '';
  });

  win.webContents.on('will-navigate', (event) => event.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  setupThemes(win, false);

  // BMP only ends when its last window is gone
  const close = () => win.destroy();
  mainWindow.once('closed', close);
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => {
    editor = undefined;
    mainWindow.off('closed', close);
    // What is active, which is the new theme if it was saved
    previewTheme();
  });
  previewTheme(values, picture);

  // As in the settings window: the preload script fills the page, and nothing else may run in it
  const html =
    '<!DOCTYPE html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; font-src https://fonts.gstatic.com"></head><body></body></html>';
  win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
};
