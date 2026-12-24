import { expect, test } from '@playwright/test';

import {
  checkSleepTimer,
  getMinutesLeft,
  getSleepAfter,
  setSleepTimer,
} from '../src/plugins/sleep-timer/timer';

const MINUTE = 60_000;
const realNow = Date.now;
let now = 0;

test.beforeEach(() => {
  now = 0;
  Date.now = () => now;
});
test.afterEach(() => {
  Date.now = realNow;
  setSleepTimer(undefined);
});

const pausesAt = (currentTime: number, duration = 200, playbackRate = 1) => {
  let paused = false;
  checkSleepTimer(
    {
      getCurrentTime: () => currentTime,
      getDuration: () => duration,
      pauseVideo: () => {
        paused = true;
      },
    },
    playbackRate,
  );
  return paused;
};

test('pauses once the minutes are over, and only once', () => {
  setSleepTimer(15);
  now = 14.5 * MINUTE;
  expect(getMinutesLeft()).toBe(1);
  expect(pausesAt(30)).toBe(false);

  now = 15 * MINUTE;
  expect(pausesAt(60)).toBe(true);
  expect(getSleepAfter()).toBeUndefined();
  expect(pausesAt(61)).toBe(false);
});

test('does not stop music that is started long after the minutes ran out', () => {
  setSleepTimer(15);
  now = 8 * 60 * MINUTE;
  expect(pausesAt(60)).toBe(false);
  expect(getSleepAfter()).toBeUndefined();
});

test('pauses shortly before the end of the song', () => {
  setSleepTimer('song');
  expect(pausesAt(0, 0)).toBe(false); // still loading
  expect(pausesAt(199)).toBe(false);
  expect(pausesAt(199.5)).toBe(true);
  expect(getSleepAfter()).toBeUndefined();
});

test('pauses earlier in a song that plays faster', () => {
  setSleepTimer('song');
  expect(pausesAt(198.5, 200, 2)).toBe(false);
  expect(pausesAt(199, 200, 2)).toBe(true);
});

test('does nothing while it is off', () => {
  expect(pausesAt(200)).toBe(false);
  expect(getMinutesLeft()).toBeUndefined();
});
