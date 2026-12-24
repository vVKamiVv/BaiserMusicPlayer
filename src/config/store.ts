import fs from 'node:fs';
import path from 'node:path';

import { app, dialog } from 'electron';

import { defaultConfig as defaults } from './defaults';
import { createPortableFolder, portableExe } from './portable';

// HACK: electron-store is ESM, but rolldown has a bug that prevents it from being imported properly in CommonJS context, so we have to use require here
/* oxlint-disable typescript/no-require-imports */
const Store = (
  require('electron-store') as {
    default: typeof import('electron-store').default;
  }
).default;
/* oxlint-enable typescript/no-require-imports */

export type IStore = InstanceType<
  typeof import('conf').default<Record<string, unknown>>
>;

// Runs when a store reaches a version: '>=3.13.0': (store) => { ... }
// A new store starts at projectVersion, so nothing up to 3.12.1 is needed here.
const migrations: Record<string, (store: IStore) => void> = {};

// Before the settings are opened: they are the first file in the data folder
if (portableExe) {
  try {
    app.setPath('userData', createPortableFolder(portableExe));
  } catch (error) {
    // Not the usual folder instead: that would leave the sign-in on this PC
    dialog.showErrorBox(
      'BaiserMusicPlayer',
      `The portable version keeps its data next to the .exe, but can't write there. Move it to another folder and start it again.\n\n${String(error)}`,
    );
    process.exit(1);
  }
}

/** Nobody has used BMP with this data folder yet. Opening the store creates the file. */
export const isFirstStart = !fs.existsSync(
  path.join(app.getPath('userData'), 'config.json'),
);

export const store = new Store<Record<string, unknown>>({
  defaults: {
    ...defaults,
    // README: 'plugin' uses deepmerge to populate the default values, so it is not necessary to include it here
  },
  clearInvalidConfig: false,
  migrations,
  // Migrations are keyed to Pear's version, not ours: raise this with each upstream merge.
  projectVersion: '3.12.1',
});
