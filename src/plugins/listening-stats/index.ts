import { t } from '@/i18n';
import { createPlugin } from '@/utils';

import { backend } from './backend';
import { renderer } from './renderer';
import { openStats } from './window';

export default createPlugin({
  name: () => t('plugins.listening-stats.name'),
  description: () => t('plugins.listening-stats.description'),
  restartNeeded: false,
  addedVersion: '0.1.X',
  config: { enabled: false },
  menu: ({ window }) => [
    {
      label: t('plugins.listening-stats.menu.open'),
      click: () => openStats(window),
    },
  ],
  backend,
  renderer,
});
