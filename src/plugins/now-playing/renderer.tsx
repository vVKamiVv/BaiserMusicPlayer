import { IconFullscreen } from '@mdui/icons/fullscreen.js';
import { createSignal } from 'solid-js';
import { render } from 'solid-js/web';

import { t } from '@/i18n';
import { getSongInfo } from '@/providers/song-info-front';
import { LitElementWrapper } from '@/solit';

import { openView } from './view';

import type { RendererContext } from '@/types/contexts';
import type { MusicPlayer } from '@/types/music-player';
import type { PluginConfig } from '@/types/plugins';

const [song, setSong] = createSignal(getSongInfo());

let stop: (() => void) | undefined;

export const onPlayerApiReady = (
  api: MusicPlayer,
  { ipc }: RendererContext<PluginConfig>,
) => {
  setSong(getSongInfo());
  ipc.on('peard:update-song-info', setSong);

  let removeView: (() => void) | undefined;
  const button = document.createElement('div');
  const dispose = render(
    () => (
      // Not on focus, which comes back here when the view closes
      <mdui-tooltip
        content={t('plugins.now-playing.templates.open')}
        placement="bottom"
        trigger="hover"
      >
        <mdui-button-icon
          aria-label={t('plugins.now-playing.templates.open')}
          id="bmp-now-playing"
          onClick={() => (removeView = openView(api, song))}
          style={{ width: '40px', height: '40px' }}
        >
          <LitElementWrapper
            elementClass={IconFullscreen}
            props={{ style: { 'font-size': '24px' } }}
          />
        </mdui-button-icon>
      </mdui-tooltip>
    ),
    button,
  );
  // The mini player's button is next to it
  document
    .querySelector('#right-content > :has(#bmp-quick-menu)')
    ?.after(button);

  stop = () => {
    removeView?.();
    dispose();
    button.remove();
  };
};

export const onUnload = () => {
  stop?.();
  stop = undefined;
};
