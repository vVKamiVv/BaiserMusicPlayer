import { render } from 'solid-js/web';

import { t } from '@/i18n';
import { createAddToToastAction } from '@/plugins/utils/renderer';
import { createPlugin } from '@/utils';

import { PlaylistToolsPanel } from './panel';
import { textOf } from './playlist';
import style from './style.css?inline';

import type { MusicPlayerAppElement } from '@/types/music-player-app-element';
import type { AppElement } from '@/types/queue';

type EditableHeader = HTMLElement & {
  data?: {
    editHeader?: {
      musicPlaylistEditHeaderRenderer?: {
        playlistId?: string;
        title?: Parameters<typeof textOf>[0];
      };
    };
  };
};

/** A change goes on after its panel is closed, and after the plugin is switched off */
let isChanging = false;

const getApp = () =>
  document.querySelector<AppElement & Partial<MusicPlayerAppElement>>(
    'ytmusic-app',
  );

/**
 * The playlist on the visible page, if the user can edit it. YouTube Music
 * keeps pages it no longer shows in the document, but hides them.
 */
const getOpenPlaylist = () => {
  const header = [
    ...document.querySelectorAll<EditableHeader>(
      '#browse-page ytmusic-editable-playlist-detail-header-renderer',
    ),
  ].find((it) => !it.closest('[hidden], [style*="display: none"]'));
  const { playlistId: id, title } =
    header?.data?.editHeader?.musicPlaylistEditHeaderRenderer ?? {};
  // Only playlists that somebody made. Liked Music and radios have other ids
  if (!header || !id?.startsWith('PL')) return undefined;
  return { header, id, title: textOf(title) };
};

export default createPlugin<
  unknown,
  unknown,
  {
    observer?: MutationObserver;
    timer?: ReturnType<typeof setTimeout>;
    button?: HTMLElement;
    panel?: { playlistId: string; close: () => void };
    onPageChange(): void;
    openPanel(): void;
    start(): void;
    stop(): void;
  }
>({
  name: () => t('plugins.playlist-tools.name'),
  description: () => t('plugins.playlist-tools.description'),
  restartNeeded: false,
  addedVersion: '0.1.X',
  config: {
    enabled: false,
  },
  stylesheets: [style],
  renderer: {
    start() {
      const button = document.createElement('button');
      button.type = 'button';
      button.className =
        'ytSpecButtonShapeNextHost ytSpecButtonShapeNextTonal ytSpecButtonShapeNextMono ytSpecButtonShapeNextSizeM';
      button.textContent = t('plugins.playlist-tools.panel.open');
      button.addEventListener('click', () => this.openPanel());
      this.button = document.createElement('div');
      this.button.className = 'ytmd-playlist-tools-open';
      this.button.append(button);

      this.onPageChange();
      this.observer = new MutationObserver(() => {
        // The page changes many times while it loads
        this.timer ??= setTimeout(() => {
          this.timer = undefined;
          this.onPageChange();
        }, 100);
      });
      this.observer.observe(document.querySelector('#browse-page')!, {
        attributeFilter: ['hidden'],
        childList: true,
        subtree: true,
      });
    },
    onPageChange() {
      const playlist = getOpenPlaylist();
      if (this.panel && this.panel.playlistId !== playlist?.id) {
        this.panel.close();
      }

      const buttons = playlist?.header.querySelector('#action-buttons');
      if (!buttons) this.button!.remove();
      else if (this.button!.parentElement !== buttons.parentElement) {
        buttons.after(this.button!);
      }
    },
    openPanel() {
      const playlist = getOpenPlaylist();
      if (!playlist || this.panel) return;

      const { id, title } = playlist;
      const notify = (text: string) =>
        getApp()?.handleAddToToastAction?.(createAddToToastAction(text));
      if (isChanging) {
        notify(t('plugins.playlist-tools.panel.busy'));
        return;
      }

      const host = document.createElement('div');
      document.body.append(host);
      const close = () => {
        this.panel = undefined;
        dispose();
        host.remove();
      };
      this.panel = { playlistId: id, close };
      const dispose = render(
        () => (
          <PlaylistToolsPanel
            notify={notify}
            onChanged={() => {
              getApp()?.networkManager?.clearCache?.();
              // Shows the changes, unless another page is open by now
              if (getOpenPlaylist()?.id === id) getApp()?.navigate?.(`VL${id}`);
            }}
            onChanging={(changing) => {
              isChanging = changing;
            }}
            onClose={close}
            playlist={{ id, title }}
            request={(path, body) => {
              const manager = getApp()?.networkManager;
              if (!manager)
                return Promise.reject(new Error('No YouTube Music'));
              // An earlier answer can have songs that are gone by now
              if (path === '/browse') manager.clearCache?.();
              return manager.fetch(path, body);
            }}
          />
        ),
        host,
      );
    },
    stop() {
      this.observer?.disconnect();
      clearTimeout(this.timer);
      this.timer = undefined;
      this.panel?.close();
      this.button?.remove();
    },
  },
});
