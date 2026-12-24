import { ProviderNames } from './index';
import { LRCLib } from './LRCLib';
import { LyricsGenius } from './LyricsGenius';
import { YTMusic } from './YTMusic';

import { config } from '../renderer/renderer';

export const providers = {
  [ProviderNames.YTMusic]: new YTMusic(),
  [ProviderNames.LRCLib]: new LRCLib(() => !!config()?.showLyricsEvenIfInexact),
  [ProviderNames.LyricsGenius]: new LyricsGenius(),
} as const;
