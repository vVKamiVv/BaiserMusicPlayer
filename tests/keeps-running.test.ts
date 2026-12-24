import { expect, test } from '@playwright/test';

import { keepsRunning } from '../src/loader/keeps-running';

const start = () => {};
const stop = () => {};

test('a part that can only end with a restart keeps running', () => {
  for (const renderer of [start, { start }]) {
    expect(keepsRunning({ restartNeeded: true, renderer }, 'renderer')).toBe(
      true,
    );
  }
});

test('other parts are stopped', () => {
  expect(
    keepsRunning(
      { restartNeeded: true, renderer: { start, stop } },
      'renderer',
    ),
  ).toBe(false);
  expect(
    keepsRunning({ restartNeeded: false, renderer: { start } }, 'renderer'),
  ).toBe(false);
  // Nothing there to keep
  expect(keepsRunning({ restartNeeded: true }, 'backend')).toBe(false);
});
