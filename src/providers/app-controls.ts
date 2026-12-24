import { app, ipcMain } from 'electron';

import * as config from '@/config';
import { portableExe } from '@/config/portable';
import { withoutLinks } from '@/providers/protocol-link';

export const restart = () => restartInternal();

export const setupAppControls = () => {
  // Only the window that asks: another one may be in front
  ipcMain.on('peard:reload', ({ sender }) => {
    sender.loadURL(config.get('url'));
  });
};

let installUpdate: (() => void) | undefined;
/**
 * A downloaded update is installed when BMP closes. That would also close the
 * copy a normal restart has just started, so the update does the restart.
 */
export const setUpdateInstaller = (install: () => void) => {
  installUpdate = install;
};

function restartInternal() {
  if (installUpdate) {
    installUpdate();
    return;
  }

  app.relaunch({
    execPath: portableExe,
    args: withoutLinks(process.argv.slice(1)),
  });
  // ExecPath will be undefined if not running portable app, resulting in default behavior
  app.quit();
}
