import { t } from '@/i18n';
import { createPlugin } from '@/utils';

import { onConfigChange, onMainLoad } from './main';
import { onMenu } from './menu';
import {
  onPlayerApiReady,
  onRendererConfigChange,
  onRendererLoad,
} from './renderer';
import style from './style.css?inline';
import { DefaultPresetList, type Preset } from './types';

export type DownloaderPluginConfig = {
  enabled: boolean;
  downloadFolder?: string;
  /** Folders for the songs, such as "{artist}/{album}". Empty: one folder */
  folderPattern: string;
  /** Such as "{track} {title}". Empty: the artist and the full title */
  fileNamePattern: string;
  downloadOnFinish?: {
    enabled: boolean;
    seconds: number;
    percent: number;
    mode: 'percent' | 'seconds';
    folder?: string;
  };
  selectedPreset: string;
  customPresetSetting: Preset;
  skipExisting: boolean;
  /** Puts the lyrics from LRCLIB into the files */
  saveLyrics: boolean;
  /** Leaves out what was downloaded from a playlist before */
  onlyNewSongs: boolean;
  playlistMaxItems?: number;
  /** Shows the download progress panel inside the app */
  showProgress: boolean;
};

export const defaultConfig: DownloaderPluginConfig = {
  enabled: false,
  downloadFolder: undefined,
  folderPattern: '',
  fileNamePattern: '',
  downloadOnFinish: {
    enabled: false,
    seconds: 20,
    percent: 10,
    mode: 'seconds',
    folder: undefined,
  },
  selectedPreset: 'mp3 (256kbps)', // Selected preset
  customPresetSetting: DefaultPresetList['mp3 (256kbps)'], // Presets
  skipExisting: false,
  saveLyrics: false,
  onlyNewSongs: false,
  playlistMaxItems: undefined,
  showProgress: true,
};

export default createPlugin({
  name: () => t('plugins.downloader.name'),
  description: () => t('plugins.downloader.description'),
  restartNeeded: true,
  config: defaultConfig,
  stylesheets: [style],
  menu: onMenu,
  backend: {
    start: onMainLoad,
    onConfigChange,
  },
  renderer: {
    start: onRendererLoad,
    onPlayerApiReady,
    onConfigChange: onRendererConfigChange,
  },
});
