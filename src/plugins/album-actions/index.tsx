import { createSignal, For, Show } from 'solid-js';
import { render } from 'solid-js/web';

import { t } from '@/i18n';
import { createPlugin } from '@/utils';
import { waitForElement } from '@/utils/wait-for-element';

import { AllButton } from './templates/all-button';

/** `songs`: the buttons of the songs that it changes */
const buttons = [
  {
    id: 'allundislike',
    label: 'Undislike all',
    type: 'dislike',
    filled: true,
    songs: '#button-shape-dislike > button[aria-pressed=true]',
    path: 'M17,4h-1H6.57C5.5,4,4.59,4.67,4.38,5.61l-1.34,6C2.77,12.85,3.82,14,5.23,14h4.23l-1.52,4.94C7.62,19.97,8.46,21,9.62,21 c0.58,0,1.14-0.24,1.52-0.65L17,14h4V4H17z M10.4,19.67C10.21,19.88,9.92,20,9.62,20c-0.26,0-0.5-0.11-0.63-0.3 c-0.07-0.1-0.15-0.26-0.09-0.47l1.52-4.94l0.4-1.29H9.46H5.23c-0.41,0-0.8-0.17-1.03-0.46c-0.12-0.15-0.25-0.4-0.18-0.72l1.34-6 C5.46,5.35,5.97,5,6.57,5H16v8.61L10.4,19.67z M20,13h-3V5h3V13z',
  },
  {
    id: 'alldislike',
    label: 'Dislike all',
    type: 'dislike',
    filled: false,
    songs: '#button-shape-dislike > button[aria-pressed=false]',
    path: 'M18,4h3v10h-3V4z M5.23,14h4.23l-1.52,4.94C7.62,19.97,8.46,21,9.62,21c0.58,0,1.14-0.24,1.52-0.65L17,14V4H6.57 C5.5,4,4.59,4.67,4.38,5.61l-1.34,6C2.77,12.85,3.82,14,5.23,14z',
  },
  {
    id: 'alllike',
    label: 'Like all',
    type: 'like',
    filled: false,
    songs: '#button-shape-like > button[aria-pressed=false]',
    path: 'M3,11h3v10H3V11z M18.77,11h-4.23l1.52-4.94C16.38,5.03,15.54,4,14.38,4c-0.58,0-1.14,0.24-1.52,0.65L7,11v10h10.43 c1.06,0,1.98-0.67,2.19-1.61l1.34-6C21.23,12.15,20.18,11,18.77,11z',
  },
  {
    id: 'allunlike',
    label: 'Unlike all',
    type: 'like',
    filled: true,
    songs: '#button-shape-like > button[aria-pressed=true]',
    path: 'M18.77,11h-4.23l1.52-4.94C16.38,5.03,15.54,4,14.38,4c-0.58,0-1.14,0.24-1.52,0.65L7,11H3v10h4h1h9.43 c1.06,0,1.98-0.67,2.19-1.61l1.34-6C21.23,12.15,20.18,11,18.77,11z M7,20H4v-8h3V20z M19.98,13.17l-1.34,6 C18.54,19.65,18.03,20,17.43,20H8v-8.61l5.6-6.06C13.79,5.12,14.08,5,14.38,5c0.26,0,0.5,0.11,0.63,0.3 c0.07,0.1,0.15,0.26,0.09,0.47l-1.52,4.94L13.18,12h1.35h4.23c0.41,0,0.8,0.17,1.03,0.46C19.92,12.61,20.05,12.86,19.98,13.17z',
  },
] as const;

export default createPlugin<
  unknown,
  unknown,
  {
    observer?: MutationObserver;
    loadObserver?: MutationObserver;
    changeObserver?: MutationObserver;
    running: boolean;
    waiting: boolean;
    onPageChange(): void;
    loadFullList: (event: MouseEvent) => void;
    applyToList(id: string, loader: HTMLElement): void;
    start(): void;
    stop(): void;
  }
>({
  name: () => t('plugins.album-actions.name'),
  description: () => t('plugins.album-actions.description'),
  restartNeeded: false,
  addedVersion: '3.2.X',
  config: {
    enabled: false,
  },
  renderer: {
    running: false,
    waiting: false,
    start() {
      this.running = true;
      // Waits for pagechange
      this.onPageChange();
      this.observer = new MutationObserver(() => {
        this.onPageChange();
      });
      this.observer.observe(document.querySelector('#browse-page')!, {
        attributes: false,
        childList: true,
        subtree: true,
      });
    },
    async onPageChange() {
      if (this.waiting) {
        return;
      } else {
        this.waiting = true;
      }
      const continuations = await waitForElement<HTMLElement>('#continuations');
      this.waiting = false;
      if (!this.running) return;

      const [shares, setShares] = createSignal<Record<string, number>>({});

      const buttonContainer = document.createElement('div');
      buttonContainer.style.display = 'flex';
      buttonContainer.style.flexDirection = 'row';

      render(
        () => (
          <For each={buttons}>
            {(button) => {
              // Not known until the whole list is there
              const share = () => shares()[button.id] ?? 50;
              return (
                <Show when={share() > 0}>
                  <AllButton
                    {...button}
                    onClick={this.loadFullList}
                    share={share()}
                  />
                </Show>
              );
            }}
          </For>
        ),
        buttonContainer,
      );

      //Finds the playlist
      const playlist =
        document.querySelector('ytmusic-playlist-shelf-renderer') ??
        document.querySelector(':nth-last-child(1 of ytmusic-shelf-renderer)');

      if (!playlist) {
        return;
      }

      // Adds an observer for every button, so it gets updated when one is clicked
      this.changeObserver?.disconnect();

      this.changeObserver = new MutationObserver(() => {
        this.stop();
        this.start();
      });
      const allButtons = playlist.querySelectorAll(
        'yt-button-shape.ytmusic-like-button-renderer',
      );
      for (const btn of allButtons) {
        this.changeObserver.observe(btn, {
          attributes: true,
          childList: false,
          subtree: false,
        });
      }
      //Determine if button is needed and colors the percentage
      const listsLength = playlist.querySelectorAll(
        '#button-shape-dislike > button',
      ).length;
      if (continuations.children.length == 0 && listsLength > 0) {
        setShares(
          Object.fromEntries(
            buttons.map(({ id, songs }) => [
              id,
              (playlist.querySelectorAll(songs).length / listsLength) * 100,
            ]),
          ),
        );
      }
      const menuParent =
        document.querySelector('#action-buttons')?.parentElement;
      if (menuParent && !document.querySelector('.like-menu')) {
        const menu = document.createElement('div');
        menu.id = 'ytmd-album-action-buttons';
        menu.className =
          'action-buttons style-scope ytmusic-responsive-header-renderer';

        menuParent.insertBefore(
          menu,
          menuParent.children[menuParent.children.length - 1],
        );
        menu.appendChild(buttonContainer);
      }
    },
    loadFullList(event: MouseEvent) {
      if (event.target instanceof Element) {
        event.stopPropagation();
        const button = event.target.closest('button') as HTMLElement;
        if (!button?.id) return;
        const id = button.id;
        const loader = document.getElementById('continuations')!;
        this.loadObserver = new MutationObserver(() => {
          this.applyToList(id, loader);
        });
        this.applyToList(id, loader);
        this.loadObserver.observe(loader, {
          attributes: true,
          childList: true,
          subtree: true,
        });
        loader?.style.setProperty('top', '0');
        loader?.style.setProperty('left', '50%');
        loader?.style.setProperty('position', 'absolute');
      }
    },
    applyToList(id: string, loader: HTMLElement) {
      if (loader.children.length != 0) return;
      this.loadObserver?.disconnect();
      const playlist =
        document.querySelector('ytmusic-playlist-shelf-renderer') ??
        document.querySelector(':nth-last-child(1 of ytmusic-shelf-renderer)');
      const songs = buttons.find((button) => button.id === id)?.songs;
      if (songs) {
        playlist
          ?.querySelectorAll<HTMLElement>(songs)
          .forEach((button) => button.click());
      }
    },
    stop() {
      this.running = false;
      this.observer?.disconnect();
      this.changeObserver?.disconnect();
      for (const menu of document.querySelectorAll(
        '#ytmd-album-action-buttons',
      )) {
        menu.remove();
      }
    },
  },
});
