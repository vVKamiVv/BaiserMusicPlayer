import fs from 'node:fs';
import path from 'node:path';

import packageJson from '../../package.json' with { type: 'json' };

/**
 * The portable version is one .exe that unpacks the app to a temporary folder
 * and starts it from there, so `process.execPath` doesn't outlive BMP. The name
 * is checked because programs started by another portable app get its variables.
 */
export const getPortableExe = (env: NodeJS.ProcessEnv) =>
  env.PORTABLE_EXECUTABLE_APP_FILENAME === packageJson.name
    ? env.PORTABLE_EXECUTABLE_FILE
    : undefined;

export const portableExe = getPortableExe(process.env);

/** The Windows installer puts its uninstaller next to the program */
export const isInstalledCopy = (exe: string) =>
  fs.existsSync(
    path.join(path.dirname(exe), `Uninstall ${path.basename(exe)}`),
  );

/** Creates the folder next to the .exe. Throws if BMP can't write there. */
export const createPortableFolder = (exe: string) => {
  const folder = path.join(
    path.dirname(exe),
    `${packageJson.productName} Data`,
  );
  fs.mkdirSync(folder, { recursive: true });
  fs.rmdirSync(fs.mkdtempSync(path.join(folder, 'write-test-')));
  return folder;
};

/**
 * When Windows shuts down while the portable version runs, the unpacked app
 * stays in the temporary folder, about 500 MB each time. Needs `original-fs`:
 * Electron's own `fs` takes app.asar for a folder.
 */
export const removeLeftovers = async (
  exe: string,
  originalFs: typeof fs.promises,
) => {
  const own = path.resolve(exe, '../..');
  const temp = path.dirname(own);

  for (const name of await originalFs.readdir(temp)) {
    const folder = path.join(temp, name);
    if (folder === own || !/^ns\w+\.tmp$/.test(name)) continue;

    const app = path.join(folder, 'app');
    try {
      await originalFs.access(path.join(app, path.basename(exe)));
      // Windows refuses this while a copy runs from there
      await originalFs.rename(app, `${app}-old`);
      await originalFs.rm(folder, { recursive: true });
    } catch {
      // Not ours, or still in use
    }
  }
};
