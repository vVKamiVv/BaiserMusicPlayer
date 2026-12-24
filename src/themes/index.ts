import fs from 'node:fs';
import path from 'node:path';

import { app, dialog, shell, type BrowserWindow } from 'electron';

import * as config from '@/config';
import { t } from '@/i18n';
import musicPlayerCss from '@/music-player.css?inline';
import { LoggerPrefix } from '@/utils';

import baiserNocturne from './baiser-nocturne.css?inline';

/** The themes that come with the app. Without .css, so no file has their name */
const builtIn = new Map([['Baiser Nocturne', baiserNocturne]]);

/** Imported themes are copied here, so moving the original does no harm */
const themesFolder = path.join(app.getPath('userData'), 'themes');

/**
 * Files in our folder are saved by name only, since the portable version can
 * move. Others have their whole path, which this leaves as it is.
 */
const locate = (file: string) => path.resolve(themesFolder, file);

/** Someone can have edited the config by hand */
const getActive = (): string[] => {
  const themes: unknown = config.get('options.themes');
  return Array.isArray(themes)
    ? themes.filter((file) => typeof file === 'string')
    : [];
};

/** Ours, the files in our folder, and active ones from elsewhere */
export const listThemes = () => {
  const own = fs.existsSync(themesFolder)
    ? fs
        .readdirSync(themesFolder, { withFileTypes: true })
        .filter((entry) => !entry.isDirectory())
        .map(({ name }) => name)
        .filter((name) => name.toLowerCase().endsWith('.css'))
    : [];
  const active = getActive();
  return [...new Set([...builtIn.keys(), ...own, ...active])].map((file) => ({
    file,
    name: path.parse(file).name,
    active: active.includes(file),
    missing: !builtIn.has(file) && !fs.existsSync(locate(file)),
  }));
};

/** The one that was switched on last wins where two themes differ */
export const setTheme = (file: string, on: boolean) => {
  const others = getActive().filter((other) => other !== file);
  config.set('options.themes', on ? [...others, file] : others);
};

/** Copies a theme to our folder, never over another one */
const addTheme = (source: string) => {
  fs.mkdirSync(themesFolder, { recursive: true });
  const { name } = path.parse(source);
  for (let copy = 1; ; copy++) {
    const file = `${name}${copy > 1 ? ` (${copy})` : ''}.css`;
    const target = locate(file);
    try {
      fs.copyFileSync(source, target, fs.constants.COPYFILE_EXCL);
      return file;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      // The same theme once more. Windows and macOS find it as blue.css too
      if (fs.readFileSync(source).equals(fs.readFileSync(target))) {
        return path.basename(fs.realpathSync.native(target));
      }
    }
  }
};

export const importThemes = async (win: BrowserWindow) => {
  const { filePaths } = await dialog.showOpenDialog(win, {
    filters: [{ name: 'CSS Files', extensions: ['css'] }],
    properties: ['openFile', 'multiSelections'],
  });
  for (const file of filePaths) {
    try {
      setTheme(addTheme(file), true);
    } catch (error) {
      dialog.showErrorBox(path.basename(file), String(error));
    }
  }
};

export const openThemesFolder = async () => {
  fs.mkdirSync(themesFolder, { recursive: true });
  await shell.openPath(themesFolder);
};

/**
 * Keeps a page in step with the chosen themes, without a restart. The other
 * windows of BMP only follow the themes that come with it: the rest are made
 * for YouTube Music's page, and can make another one unreadable.
 */
export const setupThemes = (
  { webContents }: Pick<BrowserWindow, 'webContents'>,
  isYouTube = true,
) => {
  const applied = new Map<string, Promise<string | undefined>>();

  const read = (file: string) => {
    const css = builtIn.get(file);
    if (css) return css;
    try {
      return fs.readFileSync(locate(file), 'utf-8');
    } catch {
      console.warn(
        LoggerPrefix,
        t('main.console.theme.css-file-not-found', { cssFile: file }),
      );
      return '';
    }
  };

  const update = () => {
    const active = getActive().filter((file) => isYouTube || builtIn.has(file));
    for (const [file, key] of applied) {
      if (active.includes(file)) continue;
      applied.delete(file);
      // The page can be gone by then, and its styles with it
      key
        .then((key) => webContents.removeInsertedCSS(key ?? ''))
        .catch(() => {});
    }
    for (const file of active) {
      if (applied.has(file)) continue;
      applied.set(
        file,
        webContents.insertCSS(read(file)).catch(() => undefined),
      );
    }
  };

  // Right after the page has changed, so YouTube's own look doesn't show first
  webContents.on('did-navigate', () => {
    if (isYouTube) webContents.insertCSS(musicPlayerCss).catch(() => {});
    applied.clear();
    update();
  });
  const stop = config.watch(() => {
    if (!webContents.isDestroyed() && webContents.getURL()) update();
  });
  webContents.once('destroyed', stop);
};
