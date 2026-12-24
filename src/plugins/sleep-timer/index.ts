import { t } from '@/i18n';
import { createPlugin } from '@/utils';

import { onPlayerApiReady, onUnload } from './renderer';
import style from './style.css?inline';

export default createPlugin({
  name: () => t('plugins.sleep-timer.name'),
  description: () => t('plugins.sleep-timer.description'),
  restartNeeded: false,
  addedVersion: '0.1.X',
  config: { enabled: false },
  stylesheets: [style],
  renderer: { onPlayerApiReady, stop: onUnload },
});
