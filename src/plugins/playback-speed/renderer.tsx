import { createSignal, untrack } from 'solid-js';
import { render } from 'solid-js/web';

import { t } from '@/i18n';
import {
  isMusicOrVideoTrack,
  isPlayerMenu,
} from '@/plugins/utils/renderer/check';
import { getSongMenu } from '@/providers/dom-elements';

import { SoundExtras } from './components/extras';
import { PlaybackSpeedSlider } from './components/slider';
import { setReverb } from './reverb';
import {
  findSound,
  MAX_SPEED,
  MIN_SPEED,
  NORMAL,
  withSound,
  type Sound,
} from './songs';

import type { PlaybackSpeedConfig } from './index';
import type { RendererContext } from '@/types/contexts';
import type { MusicPlayer } from '@/types/music-player';

const STORAGE_KEY = 'bmp-playback-speed-songs';

const roundToTwo = (n: number) => Math.round(n * 1e2) / 1e2;

const [sound, setSound] = createSignal(NORMAL);
let config: PlaybackSpeedConfig;
/** The song that `sound` belongs to */
let songId: string | undefined;
let stop: (() => void) | undefined;

const applySound = () => {
  const { speed, pitchFollows, reverb } = untrack(sound);
  const video = document.querySelector<HTMLVideoElement>('video');
  if (video) {
    video.playbackRate = speed;
    video.preservesPitch = !(pitchFollows || config.pitchFollowsSpeed);
  }
  setReverb(reverb);
};

// YouTube Music sets every song back to 1x
const forceSpeed = (e: Event) => {
  const video = e.target as HTMLVideoElement;
  const { speed } = untrack(sound);
  if (video.playbackRate !== speed) video.playbackRate = speed;
};

const saveSound = () => {
  if (!config.rememberPerSong || !songId) return;
  try {
    localStorage.setItem(
      STORAGE_KEY,
      withSound(localStorage.getItem(STORAGE_KEY), songId, sound()),
    );
  } catch {
    // Storage unavailable: the song just won't be remembered
  }
};

const changeSound = (change: Partial<Sound>) => {
  setSound({ ...sound(), ...change });
  applySound();
  saveSound();
};

const changeSpeed = (speed: number) =>
  changeSound({
    speed: Math.min(Math.max(speed, MIN_SPEED), MAX_SPEED),
    pitchFollows: false,
  });

export const start = async ({
  getConfig,
}: RendererContext<PlaybackSpeedConfig>) => {
  config = await getConfig();
};

export const onConfigChange = (newConfig: PlaybackSpeedConfig) => {
  const startsRemembering =
    newConfig.rememberPerSong && !config.rememberPerSong;
  config = newConfig;
  if (!stop) return;
  applySound();
  if (startsRemembering) saveSound();
};

export const onPlayerApiReady = (api: MusicPlayer) => {
  const video = document.querySelector<HTMLVideoElement>('video');
  const popups = document.querySelector('ytmusic-popup-container');
  if (!video || !popups) return;

  const container = document.createElement('div');
  const dispose = render(
    () => (
      <>
        <PlaybackSpeedSlider
          onSpeedChange={changeSpeed}
          onWheel={(e) => {
            e.preventDefault();
            // E.deltaY < 0 means wheel-up
            changeSpeed(
              roundToTwo(sound().speed + (e.deltaY < 0 ? 0.01 : -0.01)),
            );
          }}
          speed={sound().speed}
          title={t('plugins.playback-speed.templates.button')}
        />
        <SoundExtras onChange={changeSound} sound={sound()} />
      </>
    ),
    container,
  );

  const popupObserver = new MutationObserver(() => {
    const menu = getSongMenu();
    // The page uses the same menu for every song
    if (!isPlayerMenu(menu)) {
      container.remove();
      return;
    }
    if (!menu?.contains(container) && isMusicOrVideoTrack()) {
      menu?.prepend(container);
    }
  });
  popupObserver.observe(popups, { childList: true, subtree: true });

  const followSong = () => {
    const videoId = api.getVideoData()?.video_id;
    if (!videoId || videoId === songId) return;
    songId = videoId;
    if (!config.rememberPerSong) return;
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(STORAGE_KEY);
    } catch {
      // Storage unavailable: every song starts normal
    }
    setSound(findSound(saved, videoId));
    applySound();
  };

  api.addEventListener('videodatachange', followSong);
  // Comes before `videodatachange`
  video.addEventListener('emptied', followSong);
  video.addEventListener('ratechange', forceSpeed);
  video.addEventListener('peard:src-changed', forceSpeed);

  stop = () => {
    api.removeEventListener('videodatachange', followSong);
    video.removeEventListener('emptied', followSong);
    video.removeEventListener('ratechange', forceSpeed);
    video.removeEventListener('peard:src-changed', forceSpeed);
    popupObserver.disconnect();
    dispose();
    container.remove();
  };

  applySound();
  followSong();
};

export const onUnload = () => {
  stop?.();
  stop = undefined;
  songId = undefined;
  setSound(NORMAL);
  setReverb('off');
  const video = document.querySelector<HTMLVideoElement>('video');
  if (video) {
    video.playbackRate = 1;
    video.preservesPitch = true;
  }
};
