import { t } from '@/i18n';

import { state } from './backend';

import { artistListMenu } from '../blocklist/menu';

import type { SkipAiMusicPluginConfig } from './index';
import type { MenuTemplate } from '@/menu';
import type { MenuContext } from '@/types/contexts';

export const onMenu = async ({
  getConfig,
  setConfig,
  window,
  refresh,
}: MenuContext<SkipAiMusicPluginConfig>): Promise<MenuTemplate> => {
  state.refreshMenu = refresh;
  const { minScore } = await getConfig();

  return [
    {
      label: state.updatedAt
        ? t('plugins.skip-ai-music.menu.list-status', {
            count: [...state.list.values()].filter((it) => it >= minScore)
              .length,
            date: state.updatedAt.toLocaleDateString(),
          })
        : t('plugins.skip-ai-music.menu.no-list'),
      enabled: false,
    },
    {
      label: t('plugins.skip-ai-music.menu.min-score'),
      submenu: [70, 80, 90, 95].map((score) => ({
        label: `${score}%`,
        type: 'radio',
        checked: score === minScore,
        click: () => setConfig({ minScore: score }),
      })),
    },
    {
      label: t('plugins.skip-ai-music.menu.allowed'),
      submenu: await artistListMenu({
        window,
        addLabel: t('plugins.skip-ai-music.menu.allow'),
        suggestion: state.lastSkipped,
        getArtists: async () => (await getConfig()).allowedArtists,
        setArtists: (allowedArtists) => setConfig({ allowedArtists }),
      }),
    },
  ];
};
