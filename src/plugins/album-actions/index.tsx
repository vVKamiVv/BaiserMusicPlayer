import { createSignal, For, Show } from 'solid-js';
import { render } from 'solid-js/web';

import { t } from '@/i18n';
import { createPlugin } from '@/utils';

import style from './style.css?inline';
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

/** In a list that has more songs than the ones on the page */
const MORE_SONGS = '#continuations > *, ytmusic-continuation-item-renderer';

const LIST_QUIET_MS = 500;

/** An album or a playlist. Hidden pages, such as an artist's, stay outside */
const PAGE = 'ytmusic-two-column-browse-results-renderer';

const getList = () => {
  const page = document.querySelector(PAGE);
  return (
    page?.querySelector('ytmusic-playlist-shelf-renderer') ??
    page?.querySelector(':nth-last-child(1 of ytmusic-shelf-renderer)')
  );
};

/** Every page that is opened brings its own */
const getHeader = () =>
  document.querySelector<HTMLElement & { data?: unknown }>(
    `${PAGE} ytmusic-responsive-header-renderer`,
  )?.data;

type LikeButton = HTMLElement & { data?: { target?: { videoId?: string } } };

const [shares, setShares] = createSignal<Record<string, number>>({});

export default createPlugin<
  unknown,
  unknown,
  {
    observer?: MutationObserver;
    loadObserver?: MutationObserver;
    loadTimer?: ReturnType<typeof setTimeout>;
    changeObserver?: MutationObserver;
    menu?: HTMLElement;
    dispose?: () => void;
    running: boolean;
    waiting: boolean;
    onPageChange(): void;
    changeAll: (event: MouseEvent) => void;
    stopLoading(): void;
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
  stylesheets: [style],
  renderer: {
    running: false,
    waiting: false,
    start() {
      this.running = true;

      const buttonContainer = document.createElement('div');
      buttonContainer.style.display = 'flex';
      buttonContainer.style.flexDirection = 'row';
      this.dispose = render(
        () => (
          <For each={buttons}>
            {(button) => {
              // Not known until the whole list is there
              const share = () => shares()[button.id] ?? 50;
              return (
                <Show when={share() > 0}>
                  <AllButton
                    {...button}
                    onClick={this.changeAll}
                    share={share()}
                  />
                </Show>
              );
            }}
          </For>
        ),
        buttonContainer,
      );

      this.menu = document.createElement('div');
      this.menu.id = 'ytmd-album-action-buttons';
      this.menu.className =
        'action-buttons style-scope ytmusic-responsive-header-renderer';
      this.menu.append(buttonContainer);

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
      if (this.waiting) return;
      this.waiting = true;
      // The page changes many times while it loads
      await new Promise((resolve) => setTimeout(resolve, 100));
      this.waiting = false;
      if (!this.running) return;

      const list = getList();
      if (!list) return;

      // Updates the buttons when a song is liked or disliked
      this.changeObserver?.disconnect();
      this.changeObserver = new MutationObserver(() => this.onPageChange());
      this.changeObserver.observe(list, {
        subtree: true,
        attributeFilter: ['like-status'],
      });

      const songCount = list.querySelectorAll(
        '#button-shape-dislike > button',
      ).length;
      setShares(
        songCount > 0 && !list.querySelector(MORE_SONGS)
          ? Object.fromEntries(
              buttons.map(({ id, songs }) => [
                id,
                (list.querySelectorAll(songs).length / songCount) * 100,
              ]),
            )
          : {},
      );

      const parent = document.querySelector(
        `${PAGE} #action-buttons`,
      )?.parentElement;
      if (parent && this.menu!.parentElement !== parent) {
        parent.insertBefore(this.menu!, parent.lastElementChild);
      }
    },
    changeAll(event: MouseEvent) {
      event.stopPropagation();
      // After the first click, the opposite button can be in the same place
      if (event.detail > 1) return;

      const id = (event.target as Element).closest('button')?.id;
      const songs = buttons.find((button) => button.id === id)?.songs;
      const list = getList();
      if (!songs || !list) return;

      const header = getHeader();
      const changeSongs = () => {
        this.stopLoading();
        // The next page can use the same list
        if (getHeader() !== header) return;

        // Pressing a song that is in the list twice would undo it
        const done = new Set<string>();
        for (const button of list.querySelectorAll<HTMLElement>(songs)) {
          const videoId = button.closest<LikeButton>(
            'ytmusic-like-button-renderer',
          )?.data?.target?.videoId;
          if (videoId && done.has(videoId)) continue;
          if (videoId) done.add(videoId);
          button.click();
        }
      };
      // The last songs get their like buttons a moment after they appear, so
      // this waits until the list no longer changes
      const changeWhenLoaded = () => {
        clearTimeout(this.loadTimer);
        if (getHeader() !== header) this.stopLoading();
        else if (!list.querySelector(MORE_SONGS)) {
          this.loadTimer = setTimeout(changeSongs, LIST_QUIET_MS);
        }
      };

      this.stopLoading();
      list.classList.add('ytmd-load-all');
      this.loadObserver = new MutationObserver(changeWhenLoaded);
      this.loadObserver.observe(list, { childList: true, subtree: true });
      changeWhenLoaded();
    },
    stopLoading() {
      clearTimeout(this.loadTimer);
      this.loadObserver?.disconnect();
      for (const list of document.querySelectorAll('.ytmd-load-all')) {
        list.classList.remove('ytmd-load-all');
      }
    },
    stop() {
      this.running = false;
      this.observer?.disconnect();
      this.changeObserver?.disconnect();
      this.stopLoading();
      this.dispose?.();
      this.menu?.remove();
    },
  },
});
