import { IconClose } from '@mdui/icons/close.js';
import { IconMusicNote } from '@mdui/icons/music-note.js';
import { IconPause } from '@mdui/icons/pause.js';
import { IconPlayArrow } from '@mdui/icons/play-arrow.js';
import { IconSkipNext } from '@mdui/icons/skip-next.js';
import { IconSkipPrevious } from '@mdui/icons/skip-previous.js';
import {
  type Accessor,
  createMemo,
  createResource,
  createSignal,
  onCleanup,
  Show,
} from 'solid-js';
import { createStore } from 'solid-js/store';
import { render } from 'solid-js/web';

import { t } from '@/i18n';
import { getMiniLyrics } from '@/plugins/synced-lyrics/mini-lyrics';
import { config } from '@/plugins/synced-lyrics/renderer/renderer';
import { lyricsStore } from '@/plugins/synced-lyrics/renderer/store';
import { nextTrack, previousTrack } from '@/providers/player-ui';
import { LitElementWrapper } from '@/solit';
import { formatSeconds } from '@/utils/format-seconds';

import { largeCover } from './cover';
import { Lyrics } from './lyrics';

import type { SongInfo } from '@/providers/song-info';
import type { MusicPlayer } from '@/types/music-player';

const IDLE_MS = 3000;

const NowPlaying = (props: {
  api: MusicPlayer;
  song: SongInfo;
  onClose: () => void;
  viewRef: (view: HTMLDivElement) => void;
}) => {
  const read = () => ({
    time: props.api.getCurrentTime() || 0,
    duration: props.api.getDuration() || 0,
    // Playing or loading
    playing: [1, 3].includes(props.api.getPlayerState()),
  });
  const [player, setPlayer] = createStore(read());
  const timer = setInterval(() => setPlayer(read()), 100);

  const [idle, setIdle] = createSignal(false);
  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  const wake = () => {
    setIdle(false);
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => setIdle(true), IDLE_MS);
  };
  wake();

  onCleanup(() => {
    clearInterval(timer);
    clearTimeout(idleTimer);
  });

  const seek = (seconds: number) => {
    props.api.seekTo(seconds);
    setPlayer('time', seconds);
  };

  // Where the progress bar is dragged to. The song only goes there at the end.
  const [dragged, setDragged] = createSignal<number>();
  const position = () => dragged() ?? player.time;
  let playButton: HTMLButtonElement | undefined;
  const endDrag = () => {
    const seconds = dragged();
    if (seconds === undefined) return;
    seek(seconds);
    setDragged(undefined);
  };

  const [broken, setBroken] = createSignal<string[]>([]);
  const cover = createMemo(() => {
    const { imageSrc } = props.song;
    if (!imageSrc) return undefined;
    return [largeCover(imageSrc), imageSrc].find(
      (url) => !broken().includes(url),
    );
  });

  // The store keeps the last lyrics when that plugin is switched off
  const [hasLyricsPlugin] = createResource(
    () => props.song,
    () => window.mainConfig.plugins.isEnabled('synced-lyrics'),
  );
  // The store changes with every source that answers, mostly to the same lyrics
  const lyrics = createMemo(
    () =>
      hasLyricsPlugin.latest
        ? getMiniLyrics(lyricsStore.lyrics, [
            config()?.preferredProvider,
            lyricsStore.provider,
          ])
        : { state: 'none', lines: [] },
    undefined,
    { equals: (a, b) => JSON.stringify(a) === JSON.stringify(b) },
  );
  // While the next lyrics load, the cover stays where it is
  const hasLyrics = createMemo<boolean>(
    (before) =>
      lyrics().state === 'loading' ? before : lyrics().state === 'lines',
    false,
  );

  return (
    <div
      class="now-playing-view"
      classList={{ 'idle': idle(), 'with-lyrics': hasLyrics() }}
      on:keydown={wake}
      on:mousedown={(event: MouseEvent) => {
        // The focus stays, so the space bar still pauses after a click elsewhere
        if (!(event.target instanceof HTMLInputElement)) event.preventDefault();
      }}
      onPointerDown={wake}
      onPointerMove={({ movementX, movementY }) => {
        // Also comes when something moves under a mouse that lies still
        if (movementX || movementY) wake();
      }}
      ref={props.viewRef}
    >
      <Show when={cover() && props.song.imageSrc}>
        {(url) => <img alt="" class="now-playing-background" src={url()} />}
      </Show>

      <div class="now-playing-song">
        <Show
          fallback={
            <div class="now-playing-cover empty">
              <LitElementWrapper elementClass={IconMusicNote} />
            </div>
          }
          when={cover()}
        >
          {(url) => (
            <img
              alt=""
              class="now-playing-cover"
              onError={() => setBroken((urls) => [...urls, url()])}
              src={url()}
            />
          )}
        </Show>

        <h1 dir="auto">
          {props.song.title || t('plugins.now-playing.templates.nothing')}
        </h1>
        <p dir="auto">{props.song.artist}</p>

        <div class="now-playing-controls" dir="ltr">
          <input
            aria-label={t('plugins.now-playing.templates.position')}
            aria-valuetext={`${formatSeconds(position())} / ${formatSeconds(player.duration)}`}
            max={player.duration}
            min="0"
            onChange={endDrag}
            onInput={({ currentTarget }) =>
              setDragged(currentTarget.valueAsNumber)
            }
            onPointerUp={() => {
              // `change` doesn't come when it ends where it began
              endDrag();
              // For the space bar
              playButton?.focus();
            }}
            step="any"
            style={{
              '--played': `${player.duration ? (position() / player.duration) * 100 : 0}%`,
            }}
            type="range"
            value={position()}
          />
          <div class="now-playing-times">
            <span>{formatSeconds(position())}</span>
            <span>{formatSeconds(player.duration)}</span>
          </div>
          <div class="now-playing-buttons">
            <button
              aria-label={t('plugins.now-playing.templates.previous')}
              onClick={() => previousTrack()}
              type="button"
            >
              <LitElementWrapper elementClass={IconSkipPrevious} />
            </button>
            <button
              aria-label={t(
                `plugins.now-playing.templates.${player.playing ? 'pause' : 'play'}`,
              )}
              autofocus
              class="play"
              onClick={() => {
                if (player.playing) props.api.pauseVideo();
                else props.api.playVideo();
              }}
              ref={(element) => (playButton = element)}
              type="button"
            >
              <Show
                fallback={<LitElementWrapper elementClass={IconPlayArrow} />}
                when={player.playing}
              >
                <LitElementWrapper elementClass={IconPause} />
              </Show>
            </button>
            <button
              aria-label={t('plugins.now-playing.templates.next')}
              onClick={() => nextTrack()}
              type="button"
            >
              <LitElementWrapper elementClass={IconSkipNext} />
            </button>
          </div>
        </div>
      </div>

      <Show when={hasLyrics()}>
        <Lyrics lines={lyrics().lines} onSeek={seek} time={player.time} />
      </Show>

      <button
        aria-label={t('plugins.now-playing.templates.close')}
        class="now-playing-close"
        onClick={() => props.onClose()}
        type="button"
      >
        <LitElementWrapper elementClass={IconClose} />
      </button>
    </div>
  );
};

/** Returns what removes it at once */
export const openView = (api: MusicPlayer, song: Accessor<SongInfo>) => {
  let dialog!: HTMLDialogElement;
  let view!: HTMLDivElement;
  let isFullscreen = false;
  const container = document.createElement('div');

  const remove = () => {
    if (!container.isConnected) return;
    window.removeEventListener('fullscreenchange', onFullscreenChange, true);
    dialog.close(); // gives the focus back
    dispose();
    container.remove();
  };

  const close = async () => {
    await entering;
    if (document.fullscreenElement === view) {
      await document.exitFullscreen().catch(() => {});
    }
    remove();
  };

  const onFullscreenChange = (event: Event) => {
    // YouTube Music would put its player in full screen as well
    if (event.target === view) event.stopPropagation();
    if (document.fullscreenElement === view) isFullscreen = true;
    else if (isFullscreen) close(); // with Escape
  };

  // YouTube Music's shortcuts would open things behind the view. The volume
  // keys of Precise Volume may pass.
  const onKeyDown = (event: KeyboardEvent) => {
    const isVolume =
      ['ArrowUp', 'ArrowDown'].includes(event.key) &&
      !(event.target instanceof HTMLInputElement);
    if (!isVolume) event.stopPropagation();
  };

  document.body.append(container);
  const dispose = render(
    () => (
      <dialog
        aria-label={t('plugins.now-playing.name')}
        class="now-playing"
        on:keydown={onKeyDown}
        onClose={remove}
        ref={(element) => (dialog = element)}
      >
        <NowPlaying
          api={api}
          onClose={close}
          song={song()}
          viewRef={(element) => (view = element)}
        />
      </dialog>
    ),
    container,
  );

  dialog.showModal();
  window.addEventListener('fullscreenchange', onFullscreenChange, true);
  // The window goes back to how it was by itself. Without full screen, the view
  // fills the window
  const entering = view.requestFullscreen().catch(() => {});

  return remove;
};
