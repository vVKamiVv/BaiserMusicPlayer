import { IconTune } from '@mdui/icons/tune.js';
import { render } from 'solid-js/web';

import { t } from '@/i18n';
import { LitElementWrapper } from '@/solit';

/** Puts the button of the quick menu in YouTube's top bar */
export const addQuickMenuButton = () => {
  const container = document.createElement('div');
  render(
    () => (
      <mdui-tooltip
        content={t('main.settings.quick-menu.title')}
        placement="bottom"
      >
        <mdui-button-icon
          aria-label={t('main.settings.quick-menu.title')}
          id="bmp-quick-menu"
          onClick={(event) => {
            const { right, bottom } =
              event.currentTarget.getBoundingClientRect();
            window.ipcRenderer.send('peard:quick-menu', right, bottom);
          }}
          style={{ width: '40px', height: '40px' }}
        >
          <LitElementWrapper
            elementClass={IconTune}
            props={{ style: { 'font-size': '24px' } }}
          />
        </mdui-button-icon>
      </mdui-tooltip>
    ),
    container,
  );
  document.querySelector('#right-content')?.prepend(container);
};
