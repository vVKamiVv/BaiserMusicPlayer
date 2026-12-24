import { toKeyEvent } from 'keyboardevent-from-electron-accelerator';
import keyEventAreEqual from 'keyboardevents-areequal';
import { render } from 'solid-js/web';

import { t } from '@/i18n';
import {
  isMusicOrVideoTrack,
  isPlayerMenu,
} from '@/plugins/utils/renderer/check';
import { getSongMenu } from '@/providers/dom-elements';

import { PictureInPictureButton } from './templates/picture-in-picture-button';

import type { PictureInPicturePluginConfig } from './index';
import type { RendererContext } from '@/types/contexts';
import type { MusicPlayer } from '@/types/music-player';
import type { PlayerController, PlayerElement } from '@/types/player-element';

let hotkeyEvent: ReturnType<typeof toKeyEvent> | undefined;

export const onRendererConfigChange = ({
  hotkey,
}: PictureInPicturePluginConfig) => {
  hotkeyEvent = undefined;
  if (!hotkey) return;

  try {
    hotkeyEvent = toKeyEvent(hotkey);
  } catch (error) {
    // The prompt offers keys that this does not know, such as the numpad
    console.error('[picture-in-picture] Unknown hotkey', hotkey, error);
  }
};

export const onPlayerApiReady = async (
  _: MusicPlayer,
  { ipc, getConfig }: RendererContext<PictureInPicturePluginConfig>,
) => {
  onRendererConfigChange(await getConfig());
  const appLayout = document.querySelector<HTMLElement>('ytmusic-app-layout');

  const togglePictureInPicture = async () => {
    // In the mini player this always means "back", also when a video started
    const isMiniPlayer = appLayout?.classList.contains('pip');
    if (!isMiniPlayer && (await getConfig()).useNativePiP) {
      const isInPiP = document.pictureInPictureElement !== null;
      const video = document.querySelector<HTMLVideoElement>('video');
      const togglePiP = () =>
        isInPiP
          ? document.exitPictureInPicture()
          : video?.requestPictureInPicture();

      try {
        await togglePiP();
        document.querySelector<HTMLButtonElement>('#icon')?.click(); // Close the menu
        return true;
      } catch {}
    }

    ipc.send('plugin:toggle-picture-in-picture');
    return false;
  };

  window.addEventListener('keydown', (event) => {
    if (
      hotkeyEvent &&
      keyEventAreEqual(event, hotkeyEvent) &&
      !(event.composedPath()[0] as Element).matches(
        'input, textarea, [contenteditable]',
      )
    ) {
      togglePictureInPicture();
    }
  });

  const exitFullScreenButton = document.querySelector<HTMLButtonElement>(
    '.exit-fullscreen-button',
  );
  const expandMenu = document.querySelector<HTMLElement>('#expanding-menu');
  const middleControls =
    document.querySelector<HTMLButtonElement>('.middle-controls');
  const playerPage = document.querySelector<
    HTMLElement & { playerPageOpen: boolean }
  >('ytmusic-player-page');
  const togglePlayerPageButton = document.querySelector<HTMLButtonElement>(
    '.toggle-player-page-button',
  );
  const playerController =
    document.querySelector<PlayerElement>('#player')?.polymerController;
  const player = playerController
    ? (Object.getPrototypeOf(playerController) as PlayerController)
    : null;
  const onPlayerDblClick = player?.onDoubleClick;
  const mouseLeaveEventListener = () => middleControls?.click();

  const titleBar = document.querySelector<HTMLElement>(
    'nav[data-ytmd-main-panel]',
  );

  // Tells the backend the shape of the picture: a square cover or the video
  const video = document.querySelector('video');
  const sendRatio = () =>
    ipc.send(
      'plugin:picture-in-picture-ratio',
      video?.videoWidth ? video.videoWidth / video.videoHeight : 1,
    );
  sendRatio();
  video?.addEventListener('loadedmetadata', sendRatio);
  video?.addEventListener('resize', sendRatio);

  const exitButton = document.createElement('button');
  exitButton.id = 'pip-exit-button';
  exitButton.title = t('plugins.picture-in-picture.templates.button');
  exitButton.textContent = '⤢';
  exitButton.addEventListener('click', () => togglePictureInPicture());

  const pipClickEventListener = async (e: Event) => {
    e.stopPropagation();
    e.preventDefault();
    await togglePictureInPicture();
  };

  ipc.on('peard:pip-toggle', (isPip: boolean) => {
    if (player) {
      if (isPip) {
        exitFullScreenButton?.addEventListener('click', pipClickEventListener);
        player.onDoubleClick = () => {};

        expandMenu?.addEventListener('mouseleave', mouseLeaveEventListener);
        if (!playerPage?.playerPageOpen) {
          togglePlayerPageButton?.click();
        }

        document
          .querySelector<HTMLButtonElement>('.fullscreen-button')
          ?.click();
        appLayout?.classList.add('pip');
        document.body.append(exitButton);
        if (titleBar) {
          titleBar.style.display = 'none';
        }
      } else {
        exitFullScreenButton?.removeEventListener(
          'click',
          pipClickEventListener,
        );
        player.onDoubleClick = onPlayerDblClick;
        expandMenu?.removeEventListener('mouseleave', mouseLeaveEventListener);
        // The new player has no exit button
        if (exitFullScreenButton) exitFullScreenButton.click();
        else document.exitFullscreen();
        exitButton.remove();
        for (const bar of document.querySelectorAll<HTMLElement>(
          'ytmusic-nav-bar, ytmusic-player-bar',
        )) {
          bar.style.removeProperty('visibility');
        }
        appLayout?.classList.remove('pip');
        if (titleBar) {
          titleBar.style.display = 'flex';
        }
      }
    }
  });

  // YouTube Music re-renders the "open mini player" button, so a listener
  // attached to the element found at startup stops working after the first
  // round trip. Listen on the document instead and match the button there.
  document.addEventListener(
    'click',
    (e) => {
      const target = e.target as Element | null;
      if (
        target?.closest('.player-minimize-button') &&
        !appLayout?.classList.contains('pip')
      ) {
        pipClickEventListener(e);
      }
    },
    true,
  );

  const pipButtonContainer = document.createElement('div');
  pipButtonContainer.classList.add(
    'style-scope',
    'menu-item',
    'ytmusic-menu-popup-renderer',
  );
  pipButtonContainer.setAttribute('aria-disabled', 'false');
  pipButtonContainer.setAttribute('aria-selected', 'false');
  pipButtonContainer.setAttribute('role', 'option');
  pipButtonContainer.setAttribute('tabindex', '-1');

  render(
    () => (
      <PictureInPictureButton
        onClick={togglePictureInPicture}
        text={t('plugins.picture-in-picture.templates.button')}
      />
    ),
    pipButtonContainer,
  );

  const observer = new MutationObserver(() => {
    const menu = getSongMenu();

    if (
      menu?.contains(pipButtonContainer) ||
      !isMusicOrVideoTrack() ||
      !isPlayerMenu(menu)
    ) {
      return;
    }

    menu?.prepend(pipButtonContainer);
  });

  observer.observe(document.querySelector('ytmusic-popup-container')!, {
    childList: true,
    subtree: true,
  });
};
