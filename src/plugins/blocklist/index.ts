import { t } from '@/i18n';
import { createPlugin } from '@/utils';

import { onMenu, refreshMenu } from './menu';
import { renderer } from './renderer';
import style from './style.css?inline';

import type { Artist } from '@/providers/skip-songs';

export type BlocklistPluginConfig = {
  enabled: boolean;
  blockedArtists: Artist[];
};

export const defaultConfig: BlocklistPluginConfig = {
  enabled: false,
  blockedArtists: [],
};

export default createPlugin({
  name: () => t('plugins.blocklist.name'),
  description: () => t('plugins.blocklist.description'),
  authors: ['h0tp-ftw'],
  restartNeeded: false,
  addedVersion: '0.1.X',
  config: defaultConfig,
  stylesheets: [style],
  menu: onMenu,
  backend: {
    // Artists are also blocked from the page
    onConfigChange: () => refreshMenu(),
  },
  renderer,
});
