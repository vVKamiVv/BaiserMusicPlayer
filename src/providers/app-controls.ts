import path from 'node:path';

import { app, BrowserWindow, ipcMain } from 'electron';

import * as config from '@/config';
import { portableExe } from '@/config/portable';

export const restart = () => restartInternal();

export const setupAppControls = () => {
  ipcMain.on('peard:restart', restart);
  ipcMain.handle('peard:get-downloads-folder', () => app.getPath('downloads'));
  // Only the window that asks: another one may be in front
  ipcMain.on('peard:reload', ({ sender }) => {
    sender.loadURL(config.get('url'));
  });
  ipcMain.handle('peard:get-path', (_, ...args: string[]) =>
    path.join(...args),
  );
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

  app.relaunch({ execPath: portableExe });
  // ExecPath will be undefined if not running portable app, resulting in default behavior
  app.quit();
}

function sendToFrontInternal(channel: string, ...args: unknown[]) {
  for (const win of BrowserWindow.getAllWindows()) {
    win.webContents.send(channel, ...args);
  }
}

export const sendToFront =
  process.type === 'browser'
    ? sendToFrontInternal
    : () => {
        console.error('sendToFront called from renderer');
      };
