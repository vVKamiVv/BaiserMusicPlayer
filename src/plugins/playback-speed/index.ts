import { t } from '@/i18n';
import { createPlugin } from '@/utils';

import { onConfigChange, onPlayerApiReady, onUnload } from './renderer';

export type PlaybackSpeedConfig = {
  enabled: boolean;
  pitchFollowsSpeed: boolean;
};

export default createPlugin({
  name: () => t('plugins.playback-speed.name'),
  description: () => t('plugins.playback-speed.description'),
  restartNeeded: false,
  config: {
    enabled: false,
    pitchFollowsSpeed: false,
  } as PlaybackSpeedConfig,
  menu: async ({ getConfig, setConfig }) => [
    {
      label: t('plugins.playback-speed.menu.pitch-follows-speed'),
      type: 'checkbox',
      checked: (await getConfig()).pitchFollowsSpeed,
      click(item) {
        setConfig({ pitchFollowsSpeed: item.checked });
      },
    },
  ],
  renderer: {
    stop: onUnload,
    onPlayerApiReady,
    onConfigChange,
  },
});
