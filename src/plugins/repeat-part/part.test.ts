import { expect, test } from '@playwright/test';

import {
  createPart,
  hasReachedEnd,
  setRepeatedPart,
  startMarking,
  willRepeatPart,
} from './part';

test('swaps an end that comes before the start', () => {
  expect(createPart(20, 50, 200)).toEqual({ start: 20, end: 50 });
  expect(createPart(50, 20, 200)).toEqual({ start: 20, end: 50 });
});

test('is at least a second long and ends before the song does', () => {
  expect(createPart(20, 20.2, 200)).toEqual({ start: 20, end: 21 });
  expect(createPart(0, 0, 200)).toEqual({ start: 0, end: 1 });
  expect(createPart(150, 200, 200)).toEqual({ start: 150, end: 199.5 });
  expect(createPart(200, 200, 200)).toEqual({ start: 198.5, end: 199.5 });
});

const part = { start: 20, end: 50 };
const reached = (from: number, to: number, ms = 250, playbackRate = 1) =>
  hasReachedEnd(
    part,
    { time: from, at: 1000 },
    { time: to, at: 1000 + ms },
    playbackRate,
  );

test('notices when the song plays up to the end', () => {
  expect(reached(49.5, 49.75)).toBe(false);
  expect(reached(49.9, 50.15)).toBe(true);
  // From before the part
  expect(reached(10, 10.25)).toBe(false);
  // After a long hang, and at a high speed
  expect(reached(46, 51, 5000)).toBe(true);
  expect(reached(49, 51.5, 250, 10)).toBe(true);
  // Skip Silences
  expect(reached(49.9, 50.35)).toBe(true);
});

test('leaves the song alone that was moved past the end', () => {
  expect(reached(30, 80)).toBe(false);
  expect(reached(80, 80.25)).toBe(false);
});

test('knows whether the song still gets back to the start', () => {
  expect(willRepeatPart(30)).toBe(false);
  startMarking();
  expect(willRepeatPart(190)).toBe(true);
  setRepeatedPart(part);
  expect(willRepeatPart(30)).toBe(true);
  expect(willRepeatPart(50.2)).toBe(true);
  expect(willRepeatPart(60)).toBe(false);
  setRepeatedPart();
  expect(willRepeatPart(30)).toBe(false);
});
