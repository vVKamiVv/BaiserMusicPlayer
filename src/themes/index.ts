import fs from 'node:fs';
import path from 'node:path';

import { app, dialog, shell, type BrowserWindow } from 'electron';
import filenamify from 'filenamify';

import * as config from '@/config';
import { t } from '@/i18n';
import musicPlayerCss from '@/music-player.css?inline';
import { LoggerPrefix } from '@/utils';

import baiserNocturne from './baiser-nocturne.css?inline';
import {
  findProblems,
  readPicture,
  readValues,
  toCss,
  type ThemeValues,
} from './made';
import madePictureCss from './made-picture.css?inline';
import madeCss from './made.css?inline';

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

/** The values of a theme from the theme editor. They are at the start of it. */
const getValues = (file: string) => {
  if (builtIn.has(file)) return undefined;
  try {
    const opened = fs.openSync(locate(file), 'r');
    try {
      const start = Buffer.alloc(2048);
      return readValues(start.toString('utf-8', 0, fs.readSync(opened, start)));
    } finally {
      fs.closeSync(opened);
    }
  } catch {
    return undefined;
  }
};

/** It changes everything, so two of them at once make no sense */
const isWholeLook = (file: string) => builtIn.has(file) || !!getValues(file);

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
    /** Can the theme editor open it? */
    editable: own.includes(file) && !!getValues(file),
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

/** The updates of all pages that follow the themes */
const updates = new Set<(again?: boolean) => void>();
/** What the theme editor shows. Empty while it is closed. */
let draft: string[] = [];

const makeCss = (values: ThemeValues, picture: string) =>
  toCss(values, picture, {
    base: madeCss,
    picture: madePictureCss,
    fonts: baiserNocturne,
  });

/** Shows a theme in YouTube Music's page without saving it, or what is active again */
export const previewTheme = (values?: ThemeValues, picture = '') => {
  draft = values ? makeCss(values, picture) : [];
  // The one that comes back would else win against those that stayed
  for (const update of updates) update(!values);
};

export const openMadeTheme = (file: string) => {
  try {
    const css = fs.readFileSync(locate(file), 'utf-8');
    const values = readValues(css);
    return values && { values, picture: readPicture(css) };
  } catch {
    return undefined;
  }
};

/**
 * Saves a theme of the editor and shows it instead of the last look. `before`
 * is the file it was opened from, which another name renames. Returns what is
 * wrong with the name.
 */
export const saveMadeTheme = (
  name: string,
  values: ThemeValues,
  picture: string,
  before?: string,
) => {
  if (filenamify(name, { maxLength: 60 }) !== name) return 'bad-name';
  const file = `${name}.css`;
  const target = locate(file);
  const old = before && fs.existsSync(locate(before)) ? before : undefined;
  // Windows and macOS find blue.css as Blue.css too
  const isOld =
    old !== undefined &&
    fs.existsSync(target) &&
    fs.realpathSync.native(target) === fs.realpathSync.native(locate(old));
  if (
    [...builtIn.keys()].some((k) => k.toLowerCase() === name.toLowerCase()) ||
    (fs.existsSync(target) && !isOld)
  ) {
    return 'name-taken';
  }

  fs.mkdirSync(themesFolder, { recursive: true });
  // A crash while it writes leaves the last version
  const unfinished = `${target}.new`;
  try {
    fs.writeFileSync(unfinished, makeCss(values, picture).join('\n'));
    fs.renameSync(unfinished, target);
  } catch (error) {
    fs.rmSync(unfinished, { force: true });
    throw error;
  }

  const active = getActive().filter(
    (other) => other === before || (other !== file && !isWholeLook(other)),
  );
  config.set(
    'options.themes',
    before && active.includes(before)
      ? active.map((other) => (other === before ? file : other))
      : [...active, file],
  );
  if (old !== undefined && !isOld) {
    try {
      fs.rmSync(locate(old));
    } catch {
      // The new one is saved. The old one just stays in the list.
    }
  }
  draft = [];
  for (const update of updates) update(true);
  return undefined;
};

export const openThemesFolder = async () => {
  fs.mkdirSync(themesFolder, { recursive: true });
  await shell.openPath(themesFolder);
};

/**
 * Keeps a page in step with the chosen themes, without a restart. The other
 * windows of BMP only follow the themes that come with it, and those from the
 * theme editor that are easy to read: the rest are made for YouTube Music's
 * page, and can make another one unreadable.
 */
export const setupThemes = (
  { webContents }: Pick<BrowserWindow, 'webContents'>,
  isYouTube = true,
) => {
  /** By file, or by the CSS itself for what the theme editor shows */
  const applied = new Map<string, Promise<string | undefined>>();

  const read = (file: string) => {
    const css = builtIn.get(file);
    if (css) return css;
    if (!isYouTube) {
      // Only what the editor made of it: a file can have other CSS after that
      const values = getValues(file);
      return values ? makeCss(values, '').join('\n') : '';
    }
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

  const isForUs = (file: string) => {
    if (isYouTube) return !draft.length || !isWholeLook(file);
    if (builtIn.has(file)) return true;
    const values = getValues(file);
    return !!values && !findProblems(values).length;
  };

  /** `again` inserts all of them anew, in their order and with their new content */
  const update = (again = false) => {
    if (webContents.isDestroyed() || !webContents.getURL()) return;
    const shown = isYouTube ? draft : [];
    const active = [...getActive().filter(isForUs), ...shown];
    const gone = [...applied].filter(([css]) => again || !active.includes(css));
    for (const [css] of gone) applied.delete(css);
    for (const css of active) {
      if (applied.has(css)) continue;
      applied.set(
        css,
        webContents
          .insertCSS(shown.includes(css) ? css : read(css))
          .catch(() => undefined),
      );
    }
    // Last, so the page is never without a theme in between
    for (const [, key] of gone) {
      // The page can be gone by then, and its styles with it
      key
        .then((key) => webContents.removeInsertedCSS(key ?? ''))
        .catch(() => {});
    }
  };

  // Right after the page has changed, so YouTube's own look doesn't show first
  webContents.on('did-navigate', () => {
    if (isYouTube) webContents.insertCSS(musicPlayerCss).catch(() => {});
    applied.clear();
    update();
  });
  updates.add(update);
  const stop = config.watch(() => update());
  webContents.once('destroyed', () => {
    stop();
    updates.delete(update);
  });
};
