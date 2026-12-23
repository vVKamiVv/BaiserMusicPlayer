import prompt from 'custom-electron-prompt';

import { t } from '@/i18n';
import promptOptions from '@/providers/prompt-options';
import { normalizeArtist, type Artist } from '@/providers/skip-songs';

import type { BlocklistPluginConfig } from './index';
import type { MenuTemplate } from '@/menu';
import type { MenuContext } from '@/types/contexts';
import type { BrowserWindow } from 'electron';

/** Menu to add artists to a list and to take them off it */
export const artistListMenu = async ({
  window,
  addLabel,
  suggestion = '',
  getArtists,
  setArtists,
}: {
  window: BrowserWindow;
  addLabel: string;
  suggestion?: string;
  getArtists: () => Promise<Artist[]>;
  setArtists: (artists: Artist[]) => void;
}): Promise<MenuTemplate> => {
  const artists = await getArtists();

  return [
    {
      label: addLabel,
      async click() {
        const answer: string | null = await prompt(
          {
            title: addLabel,
            label: t('plugins.blocklist.menu.artist-name'),
            type: 'input',
            value: suggestion,
            width: 400,
            ...promptOptions(),
          },
          window,
        );
        const name = answer?.trim();
        if (!name) return;

        const current = await getArtists();
        if (
          !current.some(
            (artist) => normalizeArtist(artist.name) === normalizeArtist(name),
          )
        ) {
          setArtists([...current, { name }]);
        }
      },
    },
    { type: 'separator' },
    ...(artists.length
      ? artists.map(({ name, channelId }) => ({
          label: name,
          submenu: [
            {
              label: t('plugins.blocklist.menu.remove'),
              async click() {
                setArtists(
                  (await getArtists()).filter(
                    (artist) =>
                      artist.name !== name || artist.channelId !== channelId,
                  ),
                );
              },
            },
          ],
        }))
      : [{ label: t('plugins.blocklist.menu.no-artists'), enabled: false }]),
  ];
};

export let refreshMenu = () => {};

export const onMenu = ({
  getConfig,
  setConfig,
  window,
  refresh,
}: MenuContext<BlocklistPluginConfig>) => {
  refreshMenu = refresh;
  return artistListMenu({
    window,
    addLabel: t('plugins.blocklist.menu.add'),
    getArtists: async () => (await getConfig()).blockedArtists,
    setArtists: (blockedArtists) => setConfig({ blockedArtists }),
  });
};
