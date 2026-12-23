import { test, expect } from '@playwright/test';

import { createSkipper } from '../src/plugins/skip-disliked-songs/skipper';

const run = (checks: (string | undefined)[]) => {
  let skips = 0;
  const check = createSkipper(() => skips++);
  checks.forEach((id) => check(id));
  return skips;
};

test('skips a song that is still disliked on the second check', () => {
  expect(run(['a'])).toBe(0);
  expect(run(['a', 'a'])).toBe(1);
});

test('does not skip a song that only shows the last one’s dislike', () => {
  expect(run(['a', 'a', 'b', undefined])).toBe(1);
});

test('skips two disliked songs in a row, and one that comes back', () => {
  expect(run(['a', 'a', 'b', 'b', 'a', 'a'])).toBe(3);
});

test('skips once when there is no next song, and again after a new dislike', () => {
  expect(run(['a', 'a', 'a', 'a'])).toBe(1);
  expect(run(['a', 'a', 'a', undefined, 'a', 'a'])).toBe(2);
});
