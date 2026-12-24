import { t } from '@/i18n';
import { createPlugin } from '@/utils';

import style from './style.css?inline';

export default createPlugin({
  name: () => t('plugins.always-show-volume-slider.name'),
  description: () => t('plugins.always-show-volume-slider.description'),
  addedVersion: '0.1.X',
  restartNeeded: false,
  // Loaded only for plugins with a part in the window, so `renderer` stays
  stylesheets: [style],
  renderer: {},
});
