import { setTheme } from 'mdui/functions/setTheme.js';
import 'mdui/mdui.css';
import 'mdui';

import { loadI18n, setLanguage, t as i18t } from '@/i18n';
import { LoggerPrefix } from '@/utils';
import {
  defaultTrustedTypePolicy,
  registerWindowDefaultTrustedTypePolicy,
} from '@/utils/trusted-types';

import {
  createContext,
  forceLoadRendererPlugin,
  forceUnloadRendererPlugin,
  getAllLoadedRendererPlugins,
  getLoadedRendererPlugin,
  loadAllRendererPlugins,
} from './loader/renderer';
import { startingPages } from './providers/extracted-data';
import {
  getLikeStatus,
  isAdPlaying,
  isShuffled,
  nextTrack,
  previousTrack,
  setVolume,
  switchRepeat,
  toggleMute,
  toggleShuffle,
  updateLike,
} from './providers/player-ui';
import { keepQueueLoading, type NextQueuePart } from './providers/queue-loader';
import { resumeSong, type LastSong } from './providers/resume-song';
import { setupSongAudio } from './providers/song-audio';
import { setupSongInfo } from './providers/song-info-front';
import { addQuickMenuButton } from './settings/quick-button';

import type { MusicPlayer } from '@/types/music-player';
import type { MusicPlayerAppElement } from '@/types/music-player-app-element';
import type { QueueResponse } from '@/types/music-player-desktop-internal';
import type { PluginConfig, PluginDef } from '@/types/plugins';
import type { QueueElement } from '@/types/queue';
import type { SearchBoxElement } from '@/types/search-box-element';

setTheme('dark');

type PlayerBarController = {
  centerPlayerBar: () => void;
  hostElement?: HTMLElement;
  viewportSize?: number;
};

let api: (Element & MusicPlayer) | null = null;
let isPluginLoaded = false;
let isApiLoaded = false;
let firstDataLoaded = false;

registerWindowDefaultTrustedTypePolicy();

async function listenForApiLoad() {
  if (!isApiLoaded) {
    api = document.querySelector('#movie_player');
    if (api) {
      await onApiLoaded();

      return;
    }
  }
}

// One plugin's onPlayerApiReady throwing (e.g. a network-dependent fetch
// failing while offline) must not stop the app from initializing every
// other plugin - both the startup loop and the plugin:enable IPC handler
// call this instead of invoking onPlayerApiReady directly.
async function callOnPlayerApiReady(
  id: string,
  renderer: PluginDef<unknown, unknown, unknown>['renderer'],
  playerApi: MusicPlayer,
) {
  if (typeof renderer === 'function') return;
  try {
    await renderer?.onPlayerApiReady?.call(
      renderer,
      playerApi,
      createContext(id),
    );
  } catch (err) {
    console.error(
      LoggerPrefix,
      i18t('common.console.plugins.execute-failed', {
        pluginName: id,
        contextName: 'onPlayerApiReady',
      }),
    );
    console.trace(err);
  }
}

async function onApiLoaded() {
  // Workaround for macOS traffic lights
  {
    let osType = 'Unknown';
    if (window.electronIs.osx()) {
      osType = 'Macintosh';
    } else if (window.electronIs.windows()) {
      osType = 'Windows';
    } else if (window.electronIs.linux()) {
      osType = 'Linux';
    }
    document.documentElement.setAttribute('data-os', osType);
  }

  // YTM re-centers the player bar by clearing the widths of the left/right
  // controls and setting them again in the next animation frame. It does this
  // on every video data change, which can fire several times in a row while a
  // song is playing. When that runs from a frame callback (timers do with the
  // Performance Improvement plugin), a frame gets painted with the widths
  // cleared, so the song title and like buttons jump left and back.
  // Doing the clear, measure and set in one go means no frame sees the gap.
  {
    const playerBar = document.querySelector<
      HTMLElement &
        PlayerBarController & { polymerController?: PlayerBarController }
    >('ytmusic-player-bar');
    const controller = playerBar?.polymerController ?? playerBar;
    if (controller && typeof controller.centerPlayerBar === 'function') {
      controller.centerPlayerBar = function (this: PlayerBarController) {
        const host = this.hostElement ?? playerBar;
        const left = host?.querySelector<HTMLElement>('#left-controls');
        const right = host?.querySelector<HTMLElement>('#right-controls');
        if (!left || !right) return;

        left.style.width = '';
        right.style.width = '';
        // Same exceptions as YTM: these viewport sizes don't center the bar
        if (this.viewportSize === -3 || this.viewportSize === -4) return;

        const width = `${Math.max(left.offsetWidth, right.offsetWidth)}px`;
        left.style.width = width;
        right.style.width = width;
      };
    }
  }

  addQuickMenuButton();

  // Workaround for #2459
  document
    .querySelector('button.video-button.ytmusic-av-toggle')
    ?.addEventListener('click', () =>
      window.dispatchEvent(new Event('resize')),
    );

  keepQueueLoading(document, async (continuation) =>
    document
      .querySelector<MusicPlayerAppElement>('ytmusic-app')
      ?.networkManager.fetch<
        NextQueuePart | undefined,
        { continuation: string }
      >('/next', { continuation }),
  );

  window.ipcRenderer.on('peard:previous-video', () => {
    previousTrack();
  });
  window.ipcRenderer.on('peard:next-video', () => {
    nextTrack();
  });
  window.ipcRenderer.on('peard:play', (_) => {
    api?.playVideo();
  });
  window.ipcRenderer.on('peard:pause', (_) => {
    api?.pauseVideo();
  });
  window.ipcRenderer.on('peard:toggle-play', (_) => {
    // Playing or loading. After the last song of the queue it is neither.
    if ([1, 3].includes(api!.getPlayerState())) api!.pauseVideo();
    else api!.playVideo();
  });
  window.ipcRenderer.on('peard:seek-to', (_, t: number) => api!.seekTo(t));
  window.ipcRenderer.on('peard:seek-by', (_, t: number) => api!.seekBy(t));
  window.ipcRenderer.on('peard:shuffle', () => {
    toggleShuffle();
  });

  window.ipcRenderer.on('peard:get-shuffle', () => {
    window.ipcRenderer.send('peard:get-shuffle-response', isShuffled());
  });

  window.ipcRenderer.on(
    'peard:update-like',
    (_, status: 'LIKE' | 'DISLIKE' = 'LIKE') => {
      updateLike(document, status);
    },
  );
  window.ipcRenderer.on('peard:get-like-status', () => {
    window.ipcRenderer.send('peard:get-like-status-response', getLikeStatus());
  });
  window.ipcRenderer.on('peard:switch-repeat', (_, repeat: number = 1) => {
    switchRepeat(document, repeat);
  });
  window.ipcRenderer.on('peard:update-volume', (_, volume: number) => {
    setVolume(document, volume);
  });

  const isFullscreen = () => {
    const isFullscreen =
      document
        .querySelector<HTMLElement>('ytmusic-app-layout')
        ?.attributes.getNamedItem('player-fullscreened') ?? null;

    return isFullscreen !== null;
  };

  const clickFullscreenButton = (isFullscreenValue: boolean) => {
    const fullscreen = isFullscreen();
    if (isFullscreenValue === fullscreen) {
      return;
    }

    if (fullscreen) {
      const exitButton = document.querySelector<HTMLElement>(
        '.exit-fullscreen-button',
      );
      // The new player has no exit button.
      if (exitButton) exitButton.click();
      else document.exitFullscreen();
    } else {
      document.querySelector<HTMLElement>('.fullscreen-button')?.click();
    }
  };

  // In fullscreen the overlay above the video (`#song-media-window`) receives
  // the mouse moves, so the player never sees them and does not show its
  // controls again. Forward real moves to the player (throttled).
  let lastFullscreenMouseMove = 0;
  document.addEventListener(
    'mousemove',
    (e) => {
      if (!e.isTrusted || !isFullscreen()) return;
      const now = performance.now();
      if (now - lastFullscreenMouseMove < 150) return;
      lastFullscreenMouseMove = now;
      const moviePlayer = document.querySelector('#movie_player');
      if (!moviePlayer || moviePlayer.contains(e.target as Node)) return;
      moviePlayer.dispatchEvent(
        new MouseEvent('mousemove', {
          bubbles: true,
          clientX: e.clientX,
          clientY: e.clientY,
        }),
      );
    },
    true,
  );

  window.ipcRenderer.on('peard:get-fullscreen', () => {
    window.ipcRenderer.send('peard:set-fullscreen', isFullscreen());
  });

  window.ipcRenderer.on(
    'peard:click-fullscreen-button',
    (_, fullscreen: boolean | undefined) => {
      clickFullscreenButton(fullscreen ?? false);
    },
  );

  window.ipcRenderer.on('peard:toggle-mute', (_) => {
    toggleMute();
  });

  window.ipcRenderer.on('peard:get-queue', () => {
    const queue = document.querySelector<QueueElement>('#queue');
    window.ipcRenderer.send('peard:get-queue-response', {
      items: queue?.queue.getItems(),
      autoPlaying: queue?.queue.autoPlaying,
      continuation: queue?.queue.continuation,
    } satisfies QueueResponse);
  });

  window.ipcRenderer.on(
    'peard:add-to-queue',
    (_, videoId: string, queueInsertPosition: string) => {
      const queue = document.querySelector<QueueElement>('#queue');
      const app = document.querySelector<MusicPlayerAppElement>('ytmusic-app');
      if (!app) return;

      const store = queue?.queue.store.store;
      if (!store) return;

      app.networkManager
        .fetch('/music/get_queue', {
          queueContextParams: store.getState().queue.queueContextParams,
          queueInsertPosition,
          videoIds: [videoId],
        })
        .then((result) => {
          if (
            result &&
            typeof result === 'object' &&
            'queueDatas' in result &&
            Array.isArray(result.queueDatas)
          ) {
            const queueItems = store.getState().queue.items;
            const queueItemsLength = queueItems.length ?? 0;
            queue?.dispatch({
              type: 'ADD_ITEMS',
              payload: {
                nextQueueItemId: store.getState().queue.nextQueueItemId,
                index:
                  queueInsertPosition === 'INSERT_AFTER_CURRENT_VIDEO'
                    ? queueItems.findIndex(
                        (it) =>
                          (
                            it.playlistPanelVideoRenderer ||
                            it.playlistPanelVideoWrapperRenderer
                              ?.primaryRenderer.playlistPanelVideoRenderer
                          )?.selected,
                      ) + 1 || queueItemsLength
                    : queueItemsLength,
                items: result.queueDatas
                  .map((it) =>
                    typeof it === 'object' && it && 'content' in it
                      ? it.content
                      : null,
                  )
                  .filter(Boolean),
                shuffleEnabled: false,
                shouldAssignIds: true,
              },
            });
          }
        });
    },
  );
  window.ipcRenderer.on(
    'peard:move-in-queue',
    (_, fromIndex: number, toIndex: number) => {
      const queue = document.querySelector<QueueElement>('#queue');
      queue?.dispatch({
        type: 'MOVE_ITEM',
        payload: {
          fromIndex,
          toIndex,
        },
      });
    },
  );
  window.ipcRenderer.on('peard:remove-from-queue', (_, index: number) => {
    const queue = document.querySelector<QueueElement>('#queue');
    queue?.dispatch({
      type: 'REMOVE_ITEM',
      payload: index,
    });
  });
  window.ipcRenderer.on('peard:set-queue-index', (_, index: number) => {
    const queue = document.querySelector<QueueElement>('#queue');
    queue?.dispatch({
      type: 'SET_INDEX',
      payload: index,
    });
  });
  window.ipcRenderer.on('peard:clear-queue', () => {
    const queue = document.querySelector<QueueElement>('#queue');
    queue?.queue.store.store.dispatch({
      type: 'SET_PLAYER_PAGE_INFO',
      payload: { open: false },
    });
    queue?.dispatch({
      type: 'CLEAR',
    });
  });

  window.ipcRenderer.on(
    'peard:search',
    async (
      _,
      responseChannel: string,
      query: string,
      params?: string,
      continuation?: string,
    ) => {
      const app = document.querySelector<MusicPlayerAppElement>('ytmusic-app');
      const searchBox =
        document.querySelector<SearchBoxElement>('ytmusic-search-box');

      if (!app || !searchBox) return;

      const result = await app.networkManager.fetch<
        unknown,
        {
          query: string;
          params?: string;
          continuation?: string;
          suggestStats?: unknown;
        }
      >('/search', {
        query,
        params,
        continuation,
        suggestStats: searchBox.getSearchboxStats(),
      });

      window.ipcRenderer.send(responseChannel, result);
    },
  );

  const video = document.querySelector('video')!;
  // Podcast audio loads as a cross-origin <video> src; without CORS mode the
  // MediaElementAudioSourceNode below outputs zeroes ("CORS access restrictions").
  // Paired with the Access-Control-Allow-Origin header added for media responses
  // in the main process, this lets that audio through. Songs stream via MSE from a
  // same-origin blob URL, so crossOrigin has no effect on them.
  video.crossOrigin = 'anonymous';
  // A track already loading when this runs (e.g. session restore) started in
  // no-CORS mode; re-fetch direct-URL media so its audio isn't left silenced.
  // Songs use an MSE blob src and are skipped.
  if (video.src && !video.src.startsWith('blob:')) video.load();

  window.ipcRenderer
    .invoke('peard:get-last-song')
    .then((last) =>
      resumeSong(
        api!,
        video,
        isAdPlaying,
        last as LastSong | null,
        (position, isPaused) =>
          window.ipcRenderer.send('peard:position-changed', position, isPaused),
      ),
    );

  // Every song is routed through this context (createMediaElementSource), so
  // its output buffer size decides how much renderer jank playback can absorb.
  // The default 'interactive' hint asks for the smallest buffer the device
  // allows (~10 ms on WASAPI shared mode), which shows up as occasional clicks
  // and dropouts, especially on virtual devices like VB-Audio / VoiceMeeter.
  // Nothing here needs low latency, so ask for a playback-sized buffer.
  const audioContext = new AudioContext({ latencyHint: 'playback' });
  const { audioSource } = setupSongAudio(audioContext, video);
  audioSource.connect(audioContext.destination);

  for (const [id, plugin] of Object.entries(getAllLoadedRendererPlugins())) {
    if (typeof plugin.renderer !== 'function') {
      await callOnPlayerApiReady(id, plugin.renderer, api!);
    }
  }

  if (firstDataLoaded) {
    document.dispatchEvent(
      new CustomEvent('videodatachange', { detail: { name: 'dataloaded' } }),
    );
  }

  const audioCanPlayEventDispatcher = () => {
    document.dispatchEvent(
      new CustomEvent('peard:audio-can-play', {
        detail: {
          audioContext,
          audioSource,
        },
      }),
    );
  };

  const loadstartListener = () => {
    // Emit "audioCanPlay" for each video
    video.addEventListener('canplaythrough', audioCanPlayEventDispatcher, {
      once: true,
    });
  };

  if (video.readyState === 4 /* HAVE_ENOUGH_DATA (loaded) */) {
    audioCanPlayEventDispatcher();
  }

  video.addEventListener('loadstart', loadstartListener, { passive: true });

  window.ipcRenderer.send('peard:player-api-loaded');

  // Navigate to "Starting page"
  const startingPage: string = window.mainConfig.get('options.startingPage');
  if (startingPage && startingPages[startingPage]) {
    document
      .querySelector<MusicPlayerAppElement>('ytmusic-app')
      ?.navigate(startingPages[startingPage]);
  }

  // Remove upgrade button
  if (window.mainConfig.get('options.removeUpgradeButton')) {
    const itemsSelector = 'ytmusic-guide-section-renderer #items';
    let selector = 'ytmusic-guide-entry-renderer:last-child';

    const upgradeBtnIcon = document.querySelector<SVGGElement>(
      'iron-iconset-svg[name="yt-sys-icons"] #\u0079\u006f\u0075\u0074\u0075\u0062\u0065_music_monochrome',
    );
    if (upgradeBtnIcon) {
      const path = upgradeBtnIcon.firstChild as SVGPathElement;
      const data = path.getAttribute('d')!.substring(0, 15);
      selector = `ytmusic-guide-entry-renderer:has(> tp-yt-paper-item > yt-icon path[d^="${data}"])`;
    }

    const styles = document.createElement('style');
    styles.textContent = `${itemsSelector} ${selector} { display: none; }`;

    document.head.appendChild(styles);
  }

  // Hide / Force show like buttons
  const likeButtonsOptions: string = window.mainConfig.get(
    'options.likeButtons',
  );
  if (likeButtonsOptions) {
    const style = document.createElement('style');
    style.textContent = `
      ytmusic-player-bar[is-mweb-player-bar-modernization-enabled] .middle-controls-buttons.ytmusic-player-bar, #like-button-renderer {
        display: ${
          likeButtonsOptions === 'hide' ? 'none' : 'inherit'
        } !important;
      }
      ytmusic-player-bar[is-mweb-player-bar-modernization-enabled] .middle-controls.ytmusic-player-bar {
        justify-content: ${
          likeButtonsOptions === 'hide' ? 'flex-start' : 'space-between'
        } !important;
      }`;

    document.head.appendChild(style);
  }

  // Swap like button order
  if (window.mainConfig.get('options.swapLikeButtonsOrder')) {
    const style = document.createElement('style');
    style.textContent = `
      #like-button-renderer {
        display: inline-flex;
        flex-direction: row-reverse;
      }`;

    document.head.appendChild(style);
  }
}

const definePearTransElements = () => {
  customElements.define(
    'pear-trans',
    class extends HTMLElement {
      connectedCallback() {
        const key = this.getAttribute('key');
        if (key) {
          const targetHtml = i18t(key);
          (this.innerHTML as string | TrustedHTML) = defaultTrustedTypePolicy
            ? defaultTrustedTypePolicy.createHTML(targetHtml)
            : targetHtml;
        }
      }
    },
  );
};

const preload = async () => {
  await loadI18n();
  await setLanguage(window.mainConfig.get('options.language') ?? 'en');
  definePearTransElements();
  if (document.body?.dataset?.os) {
    document.body.dataset.os = navigator.userAgent;
  }
};

const main = async () => {
  await loadAllRendererPlugins();
  isPluginLoaded = true;

  window.ipcRenderer.on('plugin:unload', async (_event, id: string) => {
    await forceUnloadRendererPlugin(id);
  });
  window.ipcRenderer.on('plugin:enable', async (_event, id: string) => {
    if (getLoadedRendererPlugin(id)) return; // still running, see keepsRunning
    await forceLoadRendererPlugin(id);
    if (api) {
      const plugin = getLoadedRendererPlugin(id);
      if (plugin) await callOnPlayerApiReady(id, plugin.renderer, api);
    }
  });

  window.ipcRenderer.on(
    'config-changed',
    (_event, id: string, newConfig: PluginConfig) => {
      const plugin = getAllLoadedRendererPlugins()[id];
      if (plugin && typeof plugin.renderer !== 'function') {
        plugin.renderer?.onConfigChange?.call(plugin.renderer, newConfig);
      }
    },
  );

  // Wait for complete load of the api
  await listenForApiLoad();

  // Blocks the "Are You Still There?" popup by setting the last active time to Date.now every 15min
  setInterval(() => (window._lact = Date.now()), 900_000);

  // Setup back to front logger
  if (window.electronIs.dev()) {
    window.ipcRenderer.on('log', (_event, log: string) => {
      console.log(JSON.parse(log));
    });
  }
};

const initObserver = async () => {
  // check document.documentElement is ready
  await new Promise<void>((resolve) => {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => resolve(), {
        once: true,
      });
    } else {
      resolve();
    }
  });

  const observer = new MutationObserver(() => {
    const playerApi = document.querySelector<Element & MusicPlayer>(
      '#movie_player',
    );
    if (playerApi) {
      observer.disconnect();

      // Inject song-info provider
      setupSongInfo(playerApi);
      const dataLoadedListener = (name: string) => {
        if (!firstDataLoaded && name === 'dataloaded') {
          firstDataLoaded = true;
          playerApi.removeEventListener('videodatachange', dataLoadedListener);
        }
      };
      playerApi.addEventListener('videodatachange', dataLoadedListener);

      if (isPluginLoaded && !isApiLoaded) {
        api = playerApi;
        isApiLoaded = true;

        onApiLoaded();
      }
    }
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
  });
};

// YouTube Music puts the focus on the Previous button once when it opens with a
// song. That draws a frame around it, and the space bar would press it
const untouched = new AbortController();
for (const type of ['keydown', 'pointerdown']) {
  document.addEventListener(type, () => untouched.abort(), {
    capture: true,
    once: true,
  });
}
document.addEventListener(
  'focusin',
  ({ target }) => {
    if (target instanceof HTMLElement && target.closest('ytmusic-player-bar')) {
      target.blur();
      untouched.abort();
    }
  },
  { signal: untouched.signal },
);

initObserver().then(preload).then(main);
