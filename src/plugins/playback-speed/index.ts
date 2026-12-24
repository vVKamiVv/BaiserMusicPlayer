import { t } from '@/i18n';
import { createPlugin } from '@/utils';

import { onConfigChange, onPlayerApiReady, onUnload, start } from './renderer';
import style from './style.css?inline';

export type PlaybackSpeedConfig = {
  enabled: boolean;
  pitchFollowsSpeed: boolean;
  rememberPerSong: boolean;
};

export default createPlugin({
  name: () => t('plugins.playback-speed.name'),
  description: () => t('plugins.playback-speed.description'),
  restartNeeded: false,
  config: {
    enabled: false,
    pitchFollowsSpeed: false,
    rememberPerSong: true,
  },
  stylesheets: [style],
  menu: async ({ getConfig, setConfig }) => {
    const config = await getConfig();

    return [
      {
        label: t('plugins.playback-speed.menu.pitch-follows-speed'),
        type: 'checkbox',
        checked: config.pitchFollowsSpeed,
        click(item) {
          setConfig({ pitchFollowsSpeed: item.checked });
        },
      },
      {
        label: t('plugins.playback-speed.menu.remember-per-song'),
        type: 'checkbox',
        checked: config.rememberPerSong,
        click(item) {
          setConfig({ rememberPerSong: item.checked });
        },
      },
    ];
  },
  renderer: {
    start,
    stop: onUnload,
    onPlayerApiReady,
    onConfigChange,
  },
});
