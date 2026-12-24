import { t } from '@/i18n';
import { createPlugin } from '@/utils';

import {
  onRendererConfigChange,
  onRendererLoad,
  onRendererUnload,
} from './renderer';

export type SkipSilencesPluginConfig = {
  enabled: boolean;
  onlySkipBeginning: boolean;
};

export default createPlugin({
  name: () => t('plugins.skip-silences.name'),
  description: () => t('plugins.skip-silences.description'),
  restartNeeded: true,
  config: {
    enabled: false,
    onlySkipBeginning: false,
  } as SkipSilencesPluginConfig,
  menu: async ({ getConfig, setConfig }) => {
    const config = await getConfig();

    return [
      {
        label: t('plugins.skip-silences.menu.only-skip-beginning'),
        type: 'checkbox',
        checked: config.onlySkipBeginning,
        click(item) {
          setConfig({ onlySkipBeginning: item.checked });
        },
      },
    ];
  },
  renderer: {
    start: onRendererLoad,
    stop: onRendererUnload,
    onConfigChange: onRendererConfigChange,
  },
});
