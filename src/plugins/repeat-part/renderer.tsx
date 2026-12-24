import { createSignal, Show } from 'solid-js';
import { render } from 'solid-js/web';

import { t } from '@/i18n';

import {
  createPart,
  getRepeatedPart,
  hasReachedEnd,
  setRepeatedPart,
  startMarking,
  type Position,
} from './part';

import type { MusicPlayer } from '@/types/music-player';

/** The state is named after what the next press does */
type Step = 'mark-start' | 'mark-end' | 'stop';

/** In percent of the song */
type Mark = { start: number; length: number };

const [step, setStep] = createSignal<Step>('mark-start');
const [mark, setMark] = createSignal<Mark>();

const PartButton = (props: { onClick: () => void }) => (
  <button
    aria-label={t(`plugins.repeat-part.templates.${step()}`)}
    // The new player wears the look of the button next to it
    class={`repeat-part-button ${
      document.querySelector(
        'ytmusic-miniplayer .ytMusicMiniPlayerMuteButton button',
      )?.className ?? ''
    }`}
    data-next={step()}
    on:click={(event) => {
      // A click on the bar itself opens or closes the player page
      event.stopPropagation();
      props.onClick();
    }}
    title={t(`plugins.repeat-part.templates.${step()}`)}
    type="button"
  >
    <svg aria-hidden="true" height="24" viewBox="0 0 24 24" width="24">
      <path d="M4 5h4v2H6v10h2v2H4z" />
      <path d="M8.5 11H12V8.5l3.5 3.5-3.5 3.5V13H8.5zM16 5h4v14h-4v-2h2V7h-2z" />
    </svg>
  </button>
);

const PartMark = () => (
  <Show when={mark()}>
    {(it) => (
      <div
        class="repeat-part-mark"
        style={{
          'inset-inline-start': `${it().start}%`,
          'width': `${it().length}%`,
        }}
      />
    )}
  </Show>
);

let stop: (() => void) | undefined;

export const onPlayerApiReady = (api: MusicPlayer) => {
  const video = document.querySelector('video');
  if (!video) return;

  let songId = api.getVideoData()?.video_id;
  let start = 0;
  let last: Position = { time: 0, at: 0 };
  let timer: ReturnType<typeof setTimeout> | undefined;

  const getPosition = (): Position => ({
    time: api.getCurrentTime(),
    at: performance.now(),
  });

  const clear = () => {
    clearTimeout(timer);
    setRepeatedPart();
    setMark();
    setStep('mark-start');
  };

  const goToStart = () => {
    last = { time: start, at: performance.now() };
    api.seekTo(start);
  };

  const check = () => {
    clearTimeout(timer);
    const part = getRepeatedPart();
    if (!part || video.paused || video.seeking) return;

    const now = getPosition();
    if (hasReachedEnd(part, last, now, video.playbackRate)) {
      goToStart();
      return;
    }
    last = now;
    // `timeupdate` only comes about every quarter of a second
    const left = (part.end - now.time) / video.playbackRate;
    if (left > 0 && left < 0.3) timer = setTimeout(check, left * 1000);
  };

  // The time that passes while the player seeks or is paused isn't playing time
  const onSeek = () => {
    last.at = performance.now();
  };

  const onClick = () => {
    const duration = api.getDuration();
    if (step() === 'stop' || !duration) {
      clear();
      return;
    }

    const now = getPosition();
    if (step() === 'mark-start') {
      start = now.time;
      setMark({ start: (start / duration) * 100, length: 0 });
      setStep('mark-end');
      startMarking();
      return;
    }

    const part = createPart(start, now.time, duration);
    start = part.start;
    last = now;
    setRepeatedPart(part);
    setMark({
      start: (part.start / duration) * 100,
      length: ((part.end - part.start) / duration) * 100,
    });
    setStep('stop');
    if (now.time >= part.end) goToStart();
  };

  const button = document.createElement('div');
  button.style.display = 'contents';
  const line = document.createElement('div');
  line.style.display = 'contents';
  const disposers = [
    render(() => <PartButton onClick={onClick} />, button),
    render(() => <PartMark />, line),
  ];

  const attach = () => {
    if (!button.isConnected) {
      const oldButtons = document.querySelector('.right-controls-buttons');
      if (oldButtons) oldButtons.append(button);
      else {
        document
          .querySelector('ytmusic-miniplayer .ytMusicMiniPlayerVolumeWrapper')
          ?.before(button);
      }
    }
    if (!line.isConnected) {
      document
        .querySelector(
          '#progress-bar.ytmusic-player-bar #sliderContainer, .ytMusicMiniPlayerProgressBarWrapper',
        )
        ?.append(line);
    }
  };

  const followSong = () => {
    attach();
    const videoId = api.getVideoData()?.video_id;
    if (videoId === songId) return;
    songId = videoId;
    clear();
  };

  attach();
  api.addEventListener('videodatachange', followSong);
  // Comes before `videodatachange`
  video.addEventListener('emptied', followSong);
  video.addEventListener('timeupdate', check);
  video.addEventListener('seeking', onSeek);
  video.addEventListener('seeked', onSeek);
  video.addEventListener('playing', onSeek);

  stop = () => {
    api.removeEventListener('videodatachange', followSong);
    video.removeEventListener('emptied', followSong);
    video.removeEventListener('timeupdate', check);
    video.removeEventListener('seeking', onSeek);
    video.removeEventListener('seeked', onSeek);
    video.removeEventListener('playing', onSeek);
    clear();
    for (const dispose of disposers) dispose();
    button.remove();
    line.remove();
  };
};

export const onUnload = () => {
  stop?.();
  stop = undefined;
};
