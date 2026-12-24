import { t } from '@/i18n';
import { getSongAudio } from '@/providers/song-audio';
import { createPlugin } from '@/utils';

import {
  defaultPresets,
  presetConfigs,
  type Preset,
  type FilterConfig,
} from './presets';

import type { MenuTemplate } from '@/menu';
import type { MenuContext } from '@/types/contexts';

export type EqualizerPluginConfig = {
  enabled: boolean;
  filters: FilterConfig[];
  presets: { [preset in Preset]: boolean };
};

/** Sends the song through the filters one after the other, or past them */
const setFilters = (config?: EqualizerPluginConfig) => {
  const songAudio = getSongAudio();
  if (!songAudio) return;

  const filters = config
    ? config.filters.concat(
        defaultPresets
          .filter((preset) => config.presets[preset])
          .map((preset) => presetConfigs[preset]),
      )
    : [];

  const { audioContext, player, mediaSource } = songAudio;
  player.disconnect();
  filters
    .reduce<AudioNode>(
      (last, { type, frequency, Q, gain }) =>
        last.connect(
          new BiquadFilterNode(audioContext, { type, frequency, Q, gain }),
        ),
      player,
    )
    .connect(mediaSource);
};

export default createPlugin({
  name: () => t('plugins.equalizer.name'),
  description: () => t('plugins.equalizer.description'),
  restartNeeded: false,
  addedVersion: '3.7.X',
  config: {
    enabled: false,
    filters: [],
    presets: { 'bass-booster': false },
  } as EqualizerPluginConfig,
  menu: async ({
    getConfig,
    setConfig,
  }: MenuContext<EqualizerPluginConfig>): Promise<MenuTemplate> => {
    const config = await getConfig();

    return [
      {
        label: t('plugins.equalizer.menu.presets.label'),
        type: 'submenu',
        submenu: defaultPresets.map((preset) => ({
          label: t(`plugins.equalizer.menu.presets.list.${preset}`),
          type: 'checkbox',
          checked: config.presets[preset],
          click(item) {
            setConfig({ presets: { [preset]: item.checked } });
          },
        })),
      },
    ];
  },
  renderer: {
    async onPlayerApiReady(_, { getConfig }) {
      setFilters(await getConfig());
    },
    onConfigChange: setFilters,
    stop() {
      setFilters();
    },
  },
});
