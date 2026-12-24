import { type BrowserWindow } from 'electron';

import { t } from '@/i18n';
import prompt from '@/providers/prompt';
import promptOptions from '@/providers/prompt-options';

import { type ScrobblerPluginConfig } from './index';
import { login } from './services/lastfm';

import type { MenuTemplate } from '@/menu';
import type { MenuContext } from '@/types/contexts';

type ChangeConfig = (
  change: (config: ScrobblerPluginConfig) => void,
) => Promise<void>;

async function promptLastFmOptions(
  options: ScrobblerPluginConfig,
  changeConfig: ChangeConfig,
  window: BrowserWindow,
) {
  const output = await prompt(
    {
      title: t('plugins.scrobbler.menu.lastfm.api-settings'),
      label: t('plugins.scrobbler.menu.lastfm.api-settings'),
      type: 'multiInput',
      multiInputOptions: [
        {
          label: t('plugins.scrobbler.prompt.lastfm.api-key'),
          value: options.scrobblers.lastfm?.apiKey,
          inputAttrs: {
            type: 'text',
          },
        },
        {
          label: t('plugins.scrobbler.prompt.lastfm.api-secret'),
          value: options.scrobblers.lastfm?.secret,
          inputAttrs: {
            type: 'text',
          },
        },
      ],
      resizable: true,
      height: 360,
      ...promptOptions(),
    },
    window,
  );

  if (output) {
    await changeConfig(({ scrobblers: { lastfm } }) => {
      if (output[0]) lastfm.apiKey = output[0];
      if (output[1]) lastfm.secret = output[1];
    });
  }
}

async function promptListenbrainzOptions(
  options: ScrobblerPluginConfig,
  changeConfig: ChangeConfig,
  window: BrowserWindow,
) {
  const output = await prompt(
    {
      title: t('plugins.scrobbler.prompt.listenbrainz.token.title'),
      label: t('plugins.scrobbler.prompt.listenbrainz.token.label'),
      type: 'input',
      value: options.scrobblers.listenbrainz?.token,
      ...promptOptions(),
    },
    window,
  );

  // Empty removes the token, only null is a cancel
  if (output !== null) {
    await changeConfig((config) => {
      config.scrobblers.listenbrainz.token = output;
    });
  }
}

export const onMenu = async ({
  window,
  getConfig,
  setConfig,
}: MenuContext<ScrobblerPluginConfig>): Promise<MenuTemplate> => {
  const config = await getConfig();
  // Starts from the settings as they are now: `config` is from when the menu was
  // made, and would bring back the Last.fm session from before a new login
  const changeConfig: ChangeConfig = async (change) => {
    const newConfig = await getConfig();
    change(newConfig);
    await setConfig(newConfig);
  };

  return [
    {
      label: t('plugins.scrobbler.menu.scrobble-other-media'),
      type: 'checkbox',
      checked: Boolean(config.scrobbleOtherMedia),
      click(item) {
        changeConfig((it) => {
          it.scrobbleOtherMedia = item.checked;
        });
      },
    },
    {
      label: t('plugins.scrobbler.menu.scrobble-alternative-title'),
      type: 'checkbox',
      checked: Boolean(config.alternativeTitles),
      click(item) {
        changeConfig((it) => {
          it.alternativeTitles = item.checked;
        });
      },
    },
    {
      label: t('plugins.scrobbler.menu.scrobble-alternative-artist'),
      type: 'checkbox',
      checked: Boolean(config.alternativeArtist),
      click(item) {
        changeConfig((it) => {
          it.alternativeArtist = item.checked;
        });
      },
    },
    {
      label: 'Last.fm',
      submenu: [
        {
          label: t('main.menu.plugins.enabled'),
          type: 'checkbox',
          checked: Boolean(config.scrobblers.lastfm?.enabled),
          click(item) {
            changeConfig((it) => {
              it.scrobblers.lastfm.enabled = item.checked;
            });
          },
        },
        {
          label: t('plugins.scrobbler.menu.lastfm.login'),
          async click() {
            login(await getConfig(), setConfig, window);
          },
        },
        {
          label: t('plugins.scrobbler.menu.lastfm.api-settings'),
          async click() {
            promptLastFmOptions(await getConfig(), changeConfig, window);
          },
        },
      ],
    },
    {
      label: 'ListenBrainz',
      submenu: [
        {
          label: t('main.menu.plugins.enabled'),
          type: 'checkbox',
          checked: Boolean(config.scrobblers.listenbrainz?.enabled),
          click(item) {
            changeConfig((it) => {
              it.scrobblers.listenbrainz.enabled = item.checked;
            });
          },
        },
        {
          label: t('plugins.scrobbler.menu.listenbrainz.token'),
          async click() {
            promptListenbrainzOptions(await getConfig(), changeConfig, window);
          },
        },
      ],
    },
  ];
};
