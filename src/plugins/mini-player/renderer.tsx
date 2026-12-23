import { IconPictureInPictureAlt } from '@mdui/icons/picture-in-picture-alt.js';
import { render } from 'solid-js/web';

import { t } from '@/i18n';
import { LitElementWrapper } from '@/solit';
import { createRenderer } from '@/utils';

import type { MiniPlayerPluginConfig } from './index';
import type { RendererContext } from '@/types/contexts';

export const renderer = createRenderer({
  buttonContainer: document.createElement('div'),
  dispose: undefined as (() => void) | undefined,
  stopTime: undefined as (() => void) | undefined,

  start(ctx: RendererContext<MiniPlayerPluginConfig>) {
    this.dispose = render(
      () => (
        <mdui-tooltip content={t('plugins.mini-player.templates.open.title')}>
          <mdui-button-icon
            onClick={() => ctx.ipc.send('mini-player:open')}
            style={{ width: '40px', height: '40px' }}
          >
            <LitElementWrapper
              elementClass={IconPictureInPictureAlt}
              props={{
                style: {
                  'padding': '5px',
                  'scale': '1.5',
                  'font-size': '24px',
                },
              }}
            />
          </mdui-button-icon>
        </mdui-tooltip>
      ),
      this.buttonContainer,
    );

    document.querySelector('#right-content')?.prepend(this.buttonContainer);
  },

  onPlayerApiReady(_, { ipc }: RendererContext<MiniPlayerPluginConfig>) {
    // The app's own time updates only have whole seconds, too coarse for lyrics
    const video = document.querySelector('video');
    const sendTime = () => ipc.send('mini-player:time', video!.currentTime);
    video?.addEventListener('timeupdate', sendTime);
    this.stopTime = () => video?.removeEventListener('timeupdate', sendTime);
  },

  stop() {
    this.stopTime?.();
    this.dispose?.();
    this.buttonContainer.remove();
  },
});
