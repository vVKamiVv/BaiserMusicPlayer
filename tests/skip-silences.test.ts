import { expect, test } from '@playwright/test';

import { createSkipper } from '../src/plugins/skip-silences/skipper';

// Plays in steps of 10 ms. Like the real player it is silent for a moment
// after every seek, also where the song has sound.
const play = (silences: [from: number, to: number][], onlyBeginning = false) => {
  const video = {
    currentTime: 0,
    ended: false,
    muted: false,
    paused: false,
    readyState: 4,
    seeking: false,
    volume: 1,
  };
  const isSilent = () =>
    video.seeking ||
    silences.some(
      ([from, to]) => video.currentTime >= from && video.currentTime < to,
    );
  const skipper = createSkipper(video, () => (isSilent() ? -Infinity : -30));

  let skipped = 0;
  let loading = 0;
  for (let i = 0; i < 1000; i++) {
    video.seeking = loading > 0;
    if (loading > 0) loading--;
    else video.currentTime += 0.01;

    const before = video.currentTime;
    skipper.check(onlyBeginning);
    if (video.currentTime !== before) {
      skipped += video.currentTime - before;
      loading = 20;
    }
  }

  return skipped;
};

test('only the silence is skipped, not the music after it', () => {
  const skipped = play([[2, 5]]);

  expect(skipped).toBeGreaterThan(1.5);
  expect(skipped).toBeLessThan(3.2);
});

test('music without silence is never skipped', () => {
  expect(play([])).toBe(0);
});

test('"only skip beginning" leaves later silences alone', () => {
  expect(play([[2, 5]], true)).toBe(0);
  expect(play([[0, 3]], true)).toBeGreaterThan(1.5);
});
