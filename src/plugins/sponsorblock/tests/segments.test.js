import { test, expect } from '@playwright/test';

import { isPreviousAfterIntro, sortSegments } from '../segments';

test('Previous right after a skipped intro', () => {
  const intro = [0, 20];

  expect(isPreviousAfterIntro(intro, 22, 0.1)).toBe(true);
  // Later in the song it restarts the song
  expect(isPreviousAfterIntro(intro, 90, 0.1)).toBe(false);
  // A song that just started
  expect(isPreviousAfterIntro(intro, 0, 0.1)).toBe(false);
  // Going back into the middle of the intro
  expect(isPreviousAfterIntro(intro, 22, 10)).toBe(false);
});

test('Segment sorting', () => {
  expect(
    sortSegments([
      [0, 3],
      [7, 8],
      [5, 6],
    ]),
  ).toEqual([
    [0, 3],
    [5, 6],
    [7, 8],
  ]);

  expect(
    sortSegments([
      [0, 5],
      [6, 8],
      [4, 6],
    ]),
  ).toEqual([[0, 8]]);

  expect(
    sortSegments([
      [0, 6],
      [7, 8],
      [4, 6],
    ]),
  ).toEqual([
    [0, 6],
    [7, 8],
  ]);
});
