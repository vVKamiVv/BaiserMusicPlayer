import { t } from '@/i18n';
import prompt from '@/providers/prompt';
import promptOptions from '@/providers/prompt-options';

import type { PictureInPicturePluginConfig } from './index';
import type { MenuTemplate } from '@/menu';
import type { MenuContext } from '@/types/contexts';

export const onMenu = async ({
  window,
  getConfig,
  setConfig,
  refresh,
}: MenuContext<PictureInPicturePluginConfig>): Promise<MenuTemplate> => {
  const config = await getConfig();

  return [
    {
      label: t('plugins.picture-in-picture.menu.always-on-top'),
      type: 'checkbox',
      checked: config.alwaysOnTop,
      click(item) {
        setConfig({ alwaysOnTop: item.checked });
      },
    },
    {
      label: t('plugins.picture-in-picture.menu.save-window-position'),
      type: 'checkbox',
      checked: config.savePosition,
      click(item) {
        setConfig({ savePosition: item.checked });
      },
    },
    {
      label: t('plugins.picture-in-picture.menu.save-window-size'),
      type: 'checkbox',
      checked: config.saveSize,
      click(item) {
        setConfig({ saveSize: item.checked });
      },
    },
    {
      label: t('plugins.picture-in-picture.menu.hotkey.label'),
      type: 'checkbox',
      checked: !!config.hotkey,
      async click() {
        const output = await prompt(
          {
            title: t('plugins.picture-in-picture.menu.hotkey.prompt.title'),
            label: t('plugins.picture-in-picture.menu.hotkey.prompt.label'),
            type: 'keybind',
            keybindOptions: [
              {
                value: 'hotkey',
                label: t(
                  'plugins.picture-in-picture.menu.hotkey.prompt.keybind-options.hotkey',
                ),
                default: (await getConfig()).hotkey,
              },
            ],
            ...promptOptions(),
          },
          window,
        );

        if (output) {
          const { value, accelerator } = output[0];
          await setConfig({ [value]: accelerator });
        }
        // The click has flipped the checkbox, also if the prompt was canceled
        await refresh();
      },
    },
    {
      label: t('plugins.picture-in-picture.menu.use-native-pip'),
      type: 'checkbox',
      checked: config.useNativePiP,
      click(item) {
        setConfig({ useNativePiP: item.checked });
      },
    },
  ];
};
