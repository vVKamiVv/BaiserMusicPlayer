import { t } from '@/i18n';
import { createPlugin } from '@/utils';

import { onPlayerApiReady, onUnload } from './renderer';
import style from './style.css?inline';

export default createPlugin({
  name: () => t('plugins.now-playing.name'),
  description: () => t('plugins.now-playing.description'),
  restartNeeded: false,
  addedVersion: '0.2.X',
  config: { enabled: false },
  stylesheets: [style],
  renderer: { onPlayerApiReady, stop: onUnload },
});
