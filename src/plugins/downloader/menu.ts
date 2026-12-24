import { rmSync } from 'node:fs';

import { deepmerge } from 'deepmerge-ts';
import { dialog } from 'electron';

import { t } from '@/i18n';
import prompt, { askingWindow } from '@/providers/prompt';
import promptOptions from '@/providers/prompt-options';

import { type DownloaderPluginConfig, defaultConfig } from './index';
import { downloadPlaylist } from './main';
import { downloadedSongsFile, getFolder } from './main/utils';
import { DefaultPresetList } from './types';

import type { MenuTemplate } from '@/menu';
import type { MenuContext } from '@/types/contexts';

/** Keeps a prompt result inside sane bounds, falling back to the old value */
const toWholeNumber = (
  value: string | undefined,
  fallback: number,
  min: number,
  max: number,
) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;

  return Math.min(Math.max(Math.round(parsed), min), max);
};

/** Choices for the pattern of the folders or file names, and one to type */
const patternMenu = (
  key: 'folderPattern' | 'fileNamePattern',
  texts: string,
  presets: [pattern: string, label: string][],
  current: string,
  {
    getConfig,
    setConfig,
    refresh,
    window,
  }: MenuContext<DownloaderPluginConfig>,
): MenuTemplate => [
  ...(presets.some(([pattern]) => pattern === current)
    ? presets
    : [...presets, [current, current]]
  ).map(
    ([pattern, label]) =>
      ({
        label,
        type: 'radio',
        checked: current === pattern,
        click() {
          setConfig({ [key]: pattern });
        },
      }) satisfies MenuTemplate[number],
  ),
  { type: 'separator' },
  {
    label: t('plugins.downloader.menu.own-pattern'),
    async click() {
      const pattern = await prompt(
        {
          title: t(`${texts}.label`),
          label: t(`${texts}.description`),
          type: 'input',
          value: (await getConfig())[key],
          inputAttrs: { type: 'text', placeholder: t(`${texts}.example`) },
          ...promptOptions(),
          width: 540,
          height: 260,
          resizable: true,
        },
        window,
      ).catch(console.error);

      if (pattern === null || pattern === undefined) return;

      await setConfig({ [key]: pattern.trim() });
      // So that the new pattern is among the choices
      await refresh();
    },
  },
];

/** Builds the plugin's menu entries */
export const onMenu = async (
  context: MenuContext<DownloaderPluginConfig>,
): Promise<MenuTemplate> => {
  const { getConfig, setConfig, window } = context;
  const config = await getConfig();
  const getOnFinish = async () =>
    deepmerge(
      defaultConfig.downloadOnFinish,
      (await getConfig()).downloadOnFinish,
    );

  const finishSettingsKey = (key: string) =>
    `plugins.downloader.menu.download-finish-settings.${key}`;

  return [
    {
      label: t(finishSettingsKey('label')),
      type: 'submenu',
      submenu: [
        {
          label: t(finishSettingsKey('submenu.enabled')),
          type: 'checkbox',
          checked: (await getOnFinish()).enabled,
          async click(item) {
            setConfig({
              downloadOnFinish: {
                ...(await getOnFinish()),
                enabled: item.checked,
              },
            });
          },
        },
        {
          type: 'separator',
        },
        {
          label: t(finishSettingsKey('submenu.settings')),
          async click() {
            const onFinish = await getOnFinish();
            const { downloadFolder } = await getConfig();
            const res = await prompt(
              {
                title: t(finishSettingsKey('prompt.title')),
                label: t(finishSettingsKey('prompt.description')),
                type: 'multiInput',
                multiInputOptions: [
                  {
                    label: t(finishSettingsKey('prompt.mode')),
                    value: onFinish.mode,
                    selectOptions: {
                      seconds: t(finishSettingsKey('prompt.mode-seconds')),
                      percent: t(finishSettingsKey('prompt.mode-percent')),
                    },
                  },
                  {
                    label: t(finishSettingsKey('prompt.last-seconds')),
                    value: onFinish.seconds,
                    inputAttrs: {
                      type: 'number',
                      required: true,
                      min: '0',
                      step: '1',
                    },
                  },
                  {
                    label: t(finishSettingsKey('prompt.last-percent')),
                    value: onFinish.percent,
                    inputAttrs: {
                      type: 'number',
                      required: true,
                      min: '1',
                      max: '100',
                      step: '1',
                    },
                  },
                  {
                    label: t(finishSettingsKey('prompt.folder')),
                    value: onFinish.folder ?? '',
                    inputAttrs: {
                      type: 'text',
                      placeholder: getFolder(downloadFolder),
                    },
                  },
                ],
                ...promptOptions(),
                width: 540,
                height: 460,
                resizable: true,
              },
              window,
            ).catch(console.error);

            if (!res) {
              return;
            }

            const [mode, seconds, percent, folder] = res;
            setConfig({
              downloadOnFinish: {
                ...(await getOnFinish()),
                mode: mode === 'percent' ? 'percent' : 'seconds',
                seconds: toWholeNumber(seconds, onFinish.seconds, 0, 3600),
                percent: toWholeNumber(percent, onFinish.percent, 1, 100),
                folder: folder?.trim() ?? '',
              },
            });
          },
        },
        {
          label: t(finishSettingsKey('submenu.choose-folder')),
          async click() {
            const { downloadFolder } = await getConfig();
            const {
              filePaths: [folder],
            } = await dialog.showOpenDialog(askingWindow(window), {
              properties: ['openDirectory', 'createDirectory'],
              defaultPath: getFolder(
                (await getOnFinish()).folder || downloadFolder,
              ),
            });
            if (folder) {
              setConfig({
                downloadOnFinish: { ...(await getOnFinish()), folder },
              });
            }
          },
        },
      ],
    },

    {
      label: t('plugins.downloader.menu.download-playlist'),
      click: () => downloadPlaylist(),
    },
    {
      label: t('plugins.downloader.menu.choose-download-folder'),
      async click() {
        const {
          filePaths: [downloadFolder],
        } = await dialog.showOpenDialog(askingWindow(window), {
          properties: ['openDirectory', 'createDirectory'],
          defaultPath: getFolder((await getConfig()).downloadFolder),
        });
        if (downloadFolder) {
          setConfig({ downloadFolder });
        } // Else = user pressed cancel
      },
    },
    {
      label: t('plugins.downloader.menu.folder-pattern.label'),
      submenu: patternMenu(
        'folderPattern',
        'plugins.downloader.menu.folder-pattern',
        [
          ['', t('plugins.downloader.menu.folder-pattern.one-folder')],
          ['{artist}', t('plugins.downloader.menu.folder-pattern.artist')],
          [
            '{artist}/{album}',
            t('plugins.downloader.menu.folder-pattern.artist-and-album'),
          ],
        ],
        config.folderPattern,
        context,
      ),
    },
    {
      label: t('plugins.downloader.menu.file-name-pattern.label'),
      submenu: patternMenu(
        'fileNamePattern',
        'plugins.downloader.menu.file-name-pattern',
        [
          ['', t('plugins.downloader.menu.file-name-pattern.standard')],
          ['{artist} - {title}', '{artist} - {title}'],
          ['{track} {title}', '{track} {title}'],
        ],
        config.fileNamePattern,
        context,
      ),
    },
    {
      label: t('plugins.downloader.menu.presets'),
      submenu: [
        ...Object.keys(DefaultPresetList).map(
          (preset) =>
            ({
              label: preset,
              type: 'radio',
              checked: config.selectedPreset === preset,
              click() {
                setConfig({ selectedPreset: preset });
              },
            }) satisfies MenuTemplate[number],
        ),
        { type: 'separator' },
        {
          label: t('plugins.downloader.menu.custom-preset.label'),
          async click() {
            const currentPreset =
              (await getConfig()).customPresetSetting ??
              defaultConfig.customPresetSetting;
            const res = await prompt(
              {
                title: t('plugins.downloader.menu.custom-preset.title'),
                type: 'multiInput',
                multiInputOptions: [
                  {
                    label: t('plugins.downloader.menu.custom-preset.extension'),
                    value: currentPreset.extension ?? '',
                    inputAttrs: { type: 'text', placeholder: 'mp3' },
                  },
                  {
                    label: t(
                      'plugins.downloader.menu.custom-preset.ffmpeg-args',
                    ),
                    value: currentPreset.ffmpegArgs.join(' '),
                    inputAttrs: { type: 'text', placeholder: '-b:a 320k' },
                  },
                ],
                ...promptOptions(),
                height: 240,
                resizable: true,
              },
              window,
            ).catch(console.error);

            if (!res) {
              return;
            }

            const extension = String(res[0] ?? '').trim();
            setConfig({
              customPresetSetting: {
                extension: extension || null,
                ffmpegArgs: String(res[1] ?? '')
                  .split(' ')
                  .map((argument) => argument.trim())
                  .filter(Boolean),
              },
            });
          },
        },
      ],
    },
    {
      label: t('plugins.downloader.menu.skip-existing'),
      type: 'checkbox',
      checked: config.skipExisting,
      click(item) {
        setConfig({ skipExisting: item.checked });
      },
    },
    {
      label: t('plugins.downloader.menu.only-new-songs'),
      type: 'checkbox',
      checked: config.onlyNewSongs,
      click(item) {
        setConfig({ onlyNewSongs: item.checked });
      },
    },
    {
      label: t('plugins.downloader.menu.forget-downloaded.label'),
      async click() {
        const { response } = await dialog.showMessageBox(askingWindow(window), {
          type: 'question',
          buttons: [
            t('plugins.downloader.menu.forget-downloaded.forget'),
            t('plugins.downloader.menu.forget-downloaded.cancel'),
          ],
          defaultId: 1,
          cancelId: 1,
          title: t('plugins.downloader.menu.forget-downloaded.label'),
          message: t('plugins.downloader.menu.forget-downloaded.message'),
          detail: t('plugins.downloader.menu.forget-downloaded.detail'),
        });
        if (response === 0) rmSync(downloadedSongsFile(), { force: true });
      },
    },
    {
      label: t('plugins.downloader.menu.save-lyrics'),
      type: 'checkbox',
      checked: config.saveLyrics,
      click(item) {
        setConfig({ saveLyrics: item.checked });
      },
    },
    {
      label: t('plugins.downloader.menu.show-progress'),
      type: 'checkbox',
      checked: config.showProgress ?? true,
      click(item) {
        setConfig({ showProgress: item.checked });
      },
    },
    {
      label: t('plugins.downloader.menu.playlist-max-items.label'),
      async click() {
        const res = await prompt(
          {
            title: t('plugins.downloader.menu.playlist-max-items.title'),
            label: t('plugins.downloader.menu.playlist-max-items.description'),
            type: 'input',
            value: String((await getConfig()).playlistMaxItems ?? 0),
            inputAttrs: { type: 'number', min: '0', step: '1' },
            ...promptOptions(),
          },
          window,
        ).catch(console.error);

        if (res === null || res === undefined) {
          return;
        }

        const value = Number(res);
        setConfig({
          playlistMaxItems:
            Number.isFinite(value) && value > 0 ? Math.floor(value) : 0,
        });
      },
    },
  ];
};
