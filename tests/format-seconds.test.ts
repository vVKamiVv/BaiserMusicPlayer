import { expect, test } from '@playwright/test';

import { formatSeconds } from '../src/utils/format-seconds';

test('a length is shown as minutes and seconds', () => {
  expect(formatSeconds(0)).toBe('0:00');
  expect(formatSeconds(83.4)).toBe('1:23');
  expect(formatSeconds(3605)).toBe('60:05');
});
