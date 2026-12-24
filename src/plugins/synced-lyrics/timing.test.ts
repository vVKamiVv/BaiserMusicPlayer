import { test, expect } from '@playwright/test';

import {
  fitTiming,
  isTimedForVersion,
  retimeLines,
  SAME_TIMING,
  timingFromLength,
} from './timing';

test('takes the speed from the length only if it is a likely one', () => {
  expect(timingFromLength(160, 200, false)).toEqual({ rate: 0.8, start: 0 });
  expect(timingFromLength(250, 200, true)).toEqual({ rate: 1.25, start: 0 });
  // Longer than the original although it is faster, or an hour of a loop
  expect(timingFromLength(210, 200, false)).toBeNull();
  expect(timingFromLength(3600, 200, true)).toBeNull();
});

test('one clicked line moves all, a second one later corrects the speed', () => {
  const one = [{ time: 20_000, heardAt: 21_000 }];
  expect(fitTiming(one, 0.8)).toEqual({ rate: 0.8, start: 5000 });

  // Too close together to say something about the speed
  const close = [...one, { time: 25_000, heardAt: 25_000 }];
  expect(fitTiming(close, 0.8).rate).toBe(0.8);

  const { rate, start } = fitTiming(
    [...one, { time: 120_000, heardAt: 111_000 }],
    0.8,
  );
  expect(rate).toBeCloseTo(0.9);
  expect(start).toBeCloseTo(3000);
});

test('moves lines to another timing and back', () => {
  const lines = [
    { time: '00:10:00', timeInMs: 10_000, duration: 5000, text: 'a' },
    { time: '01:15:00', timeInMs: 75_000, duration: 2000, text: 'b' },
  ];
  const faster = { rate: 0.8, start: 1000 };

  const moved = retimeLines(lines, SAME_TIMING, faster);
  expect(moved).toEqual([
    { time: '00:09:00', timeInMs: 9000, duration: 4000, text: 'a' },
    { time: '01:01:00', timeInMs: 61_000, duration: 1600, text: 'b' },
  ]);
  expect(retimeLines(moved, faster, SAME_TIMING)).toEqual(lines);
});

test("doesn't take the original's lines for those of a slowed version", () => {
  const until = (last: number) =>
    [10_000, last, 239_000].map((timeInMs, i) => ({
      time: '',
      timeInMs,
      duration: 0,
      text: i === 2 ? '' : 'a',
    }));
  const original = { lines: until(180_000), duration: 200 };

  expect(isTimedForVersion(until(216_000), 240, original)).toBe(true);
  expect(isTimedForVersion(until(180_500), 240, original)).toBe(false);
  // Past the end of a faster version
  expect(isTimedForVersion(until(180_000), 160, original)).toBe(false);
  // Hardly any difference in speed
  expect(isTimedForVersion(until(181_000), 202, original)).toBe(true);
  expect(isTimedForVersion(until(180_000), 240, { duration: 200 })).toBe(true);
});
