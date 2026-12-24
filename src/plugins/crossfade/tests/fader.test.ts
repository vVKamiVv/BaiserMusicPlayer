import { expect, test } from '@playwright/test';

import { VolumeFader } from '../fader';

test('a fade moves any volume control to its end and then reports back', async () => {
  const seen: number[] = [];
  let level = 0.6;
  const control = {
    get volume() {
      return level;
    },
    set volume(value: number) {
      level = value;
      seen.push(value);
    },
  };

  await new Promise<void>((resolve) => {
    new VolumeFader(control, {
      fadeScaling: 'linear',
      fadeDuration: 200,
    }).fadeTo(0, resolve);
  });

  expect(level).toBe(0);
  expect(seen.length).toBeGreaterThan(3);
  expect(seen).toEqual([...seen].sort((a, b) => b - a));
});

test('a stopped fade leaves the volume alone', async () => {
  const control = { volume: 0 };
  const fader = new VolumeFader(control, {
    fadeScaling: 'linear',
    fadeDuration: 100,
  });
  fader.fadeTo(1, () => {});
  fader.stop();
  const stoppedAt = control.volume;
  await new Promise((resolve) => setTimeout(resolve, 150));

  expect(control.volume).toBe(stoppedAt);
});

test('a fade of 0 ms jumps to its end', () => {
  const control = { volume: 0 };
  let isDone = false;
  new VolumeFader(control, { fadeDuration: 0 }).fadeTo(1, () => {
    isDone = true;
  });

  expect(control.volume).toBe(1);
  expect(isDone).toBe(true);
});
