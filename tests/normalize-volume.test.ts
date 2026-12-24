import { expect, test } from '@playwright/test';

import { getSongGain } from '../src/plugins/normalize-volume/normalize';

import type { GetPlayerResponse } from '../src/types/get-player-response';

const gainOf = (audioConfig?: object) =>
  getSongGain({
    getPlayerResponse: () =>
      ({ playerConfig: { audioConfig } }) as unknown as GetPlayerResponse,
  });

// With the numbers YouTube gives for real songs
test('songs end up at the same level', () => {
  // "Chopin - Nocturne op.9 No.2"
  expect(
    gainOf({ loudnessDb: -15.78, perceptualLoudnessDb: -22.78 }),
  ).toBeCloseTo(8.78);
  // "Shape of You"
  expect(
    gainOf({ loudnessDb: -0.65, perceptualLoudnessDb: -7.65 }),
  ).toBeCloseTo(-6.35);
});

test('what YouTube turns down itself is not turned down twice', () => {
  // "Nocturnal": YouTube already takes 1.19 dB away
  expect(
    gainOf({ loudnessDb: 1.19, perceptualLoudnessDb: -5.81 }),
  ).toBeCloseTo(-7);
});

test('very quiet recordings are raised by 12 dB at most', () => {
  expect(gainOf({ loudnessDb: -30, perceptualLoudnessDb: -37 })).toBe(12);
});

test('songs without a known loudness count as loud', () => {
  expect(gainOf({})).toBe(-7);
  expect(gainOf()).toBe(-7);
});

test('nothing changes while no song is loaded', () => {
  expect(getSongGain({ getPlayerResponse: () => null })).toBeUndefined();
});
