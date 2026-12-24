import { createSignal, For } from 'solid-js';
import { render } from 'solid-js/web';

import { t } from '@/i18n';
import { isPlayerMenu } from '@/plugins/utils/renderer/check';
import { getSongMenu } from '@/providers/dom-elements';

import {
  checkSleepTimer,
  getMinutesLeft,
  getSleepAfter,
  setSleepTimer,
} from './timer';

import type { MusicPlayer } from '@/types/music-player';

const MINUTES = [5, 10, 15, 30, 45, 60];

const [after, setAfter] = createSignal(getSleepAfter());
const [minutesLeft, setMinutesLeft] = createSignal(getMinutesLeft());

const refresh = () => {
  setAfter(getSleepAfter());
  setMinutesLeft(getMinutesLeft());
};

const SleepTimerRow = () => (
  <label class="sleep-timer-row style-scope menu-item ytmusic-menu-popup-renderer">
    <svg class="sleep-timer-icon" viewBox="0 0 24 24">
      <path d="M12 3a9 9 0 1 0 9 9 7 7 0 0 1-9-9Zm-1.9 2.3A9 9 0 0 0 18.7 14 7 7 0 1 1 10.1 5.3Z" />
    </svg>
    <span>{t('plugins.sleep-timer.templates.label')}</span>
    <select
      // The menu would use the keys for its own entries. `on:`, as `onKeyDown`
      // would only be called after the menu.
      on:keydown={(event) => event.key !== 'Escape' && event.stopPropagation()}
      onChange={({ currentTarget: { value } }) => {
        setSleepTimer(value === 'song' ? value : Number(value) || undefined);
        refresh();
      }}
    >
      <option selected={after() === undefined} value="">
        {t('plugins.sleep-timer.templates.off')}
      </option>
      <For each={MINUTES}>
        {(minutes) => (
          <option selected={after() === minutes} value={minutes}>
            {after() === minutes
              ? t('plugins.sleep-timer.templates.left', {
                  minutes: minutesLeft(),
                })
              : t('plugins.sleep-timer.templates.minutes', { minutes })}
          </option>
        )}
      </For>
      <option selected={after() === 'song'} value="song">
        {t('plugins.sleep-timer.templates.end-of-song')}
      </option>
    </select>
  </label>
);

let stop: (() => void) | undefined;

export const onPlayerApiReady = (api: MusicPlayer) => {
  const video = document.querySelector('video');
  const popups = document.querySelector('ytmusic-popup-container');
  if (!video || !popups) return;

  const row = document.createElement('div');
  const dispose = render(() => <SleepTimerRow />, row);

  const observer = new MutationObserver(() => {
    const menu = getSongMenu();
    // The page uses the same menu for every song
    if (!isPlayerMenu(menu)) {
      row.remove();
      return;
    }
    refresh();
    if (!menu?.contains(row)) menu?.prepend(row);
  });
  observer.observe(popups, { childList: true, subtree: true });

  const check = () => checkSleepTimer(api, video.playbackRate);
  video.addEventListener('timeupdate', check);

  stop = () => {
    video.removeEventListener('timeupdate', check);
    observer.disconnect();
    dispose();
    row.remove();
    setSleepTimer(undefined);
  };
};

export const onUnload = () => {
  stop?.();
  stop = undefined;
};
