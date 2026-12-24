import { dialog, shell, type BrowserWindow } from 'electron';
import electronUpdater, { type ProgressInfo } from 'electron-updater';

import { t } from '@/i18n';
import { setUpdateInstaller } from '@/providers/app-controls';
import { LoggerPrefix } from '@/utils';

/**
 * Downloads the update that the last check found and asks when to install it.
 * Without an answer it is installed when BMP closes. Only for an installed copy.
 */
export const downloadUpdate = async (
  window: BrowserWindow | null,
  downloadLink: string,
) => {
  const { autoUpdater } = electronUpdater;
  const setProgress = (progress: number) => {
    if (window && !window.isDestroyed()) window.setProgressBar(progress);
  };
  const onProgress = ({ percent }: ProgressInfo) => setProgress(percent / 100);

  autoUpdater.on('download-progress', onProgress);
  try {
    await autoUpdater.downloadUpdate();
  } catch (error) {
    console.error(LoggerPrefix, error);
    const { response } = await dialog.showMessageBox({
      type: 'error',
      buttons: [
        t('main.dialog.update-available.buttons.ok'),
        t('main.dialog.update-available.buttons.download'),
      ],
      title: t('main.dialog.update-failed.title'),
      message: t('main.dialog.update-failed.message'),
      detail: t('main.dialog.update-failed.detail', { downloadLink }),
      defaultId: 1,
      cancelId: 0,
    });
    if (response === 1) await shell.openExternal(downloadLink);
    return;
  } finally {
    autoUpdater.off('download-progress', onProgress);
    setProgress(-1);
  }

  const installAndRestart = () => autoUpdater.quitAndInstall(true, true);
  setUpdateInstaller(installAndRestart);

  const { response } = await dialog.showMessageBox({
    type: 'info',
    buttons: [
      t('main.dialog.update-ready.buttons.later'),
      t('main.dialog.update-ready.buttons.restart'),
    ],
    title: t('main.dialog.update-ready.title'),
    message: t('main.dialog.update-ready.message'),
    detail: t('main.dialog.update-ready.detail'),
    defaultId: 1,
    cancelId: 0,
  });
  if (response === 1) installAndRestart();
};
