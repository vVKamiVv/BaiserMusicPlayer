import { test, expect } from '@playwright/test';

import { getPiPBounds } from '../src/plugins/picture-in-picture/bounds';

const screen = { x: 0, y: 0, width: 1920, height: 1040 };
const second = { x: 1920, y: 100, width: 1280, height: 680 };

test('the mini player has the shape of its picture and stays on the screen', () => {
  const bounds = (...args: Parameters<typeof getPiPBounds>) =>
    Object.values<number>(getPiPBounds(...args));

  // A cover, a video, and narrower than the player bar allows
  expect(bounds(10, 10, 450, 1, screen)).toEqual([10, 10, 450, 450]);
  expect(bounds(10, 10, 450, 16 / 9, screen)).toEqual([10, 10, 450, 253]);
  expect(bounds(10, 10, 100, 1, screen)).toEqual([10, 10, 325, 325]);

  // Placed outside, near the corner, and on a second screen
  expect(bounds(-50, -50, 450, 1, screen)).toEqual([0, 0, 450, 450]);
  expect(bounds(1800, 900, 450, 1, screen)).toEqual([1470, 590, 450, 450]);
  expect(bounds(0, 0, 450, 1, second)).toEqual([1920, 100, 450, 450]);

  // Larger than the screen: a cover is as high as it, a video as wide
  expect(bounds(300, 300, 1100, 1, second)).toEqual([1920, 100, 680, 680]);
  expect(bounds(0, 0, 3000, 2, screen)).toEqual([0, 0, 1920, 960]);
});
