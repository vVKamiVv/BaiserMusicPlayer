import { test, expect } from '@playwright/test';

import {
  getLastFmError,
  getStartTime,
  INVALID_SESSION,
} from '../services/submission';

test('A scrobble has the time the song started, in seconds', () => {
  expect(getStartTime(90, 1_700_000_090_999)).toBe(1_700_000_000);
  expect(getStartTime(90.5, 1_700_000_090_000)).toBe(1_699_999_999);
  expect(getStartTime(undefined, 1_700_000_000_000)).toBe(1_700_000_000);
});

test('Reads the error in an answer of Last.fm', async () => {
  const answer = (body: unknown, status: number) =>
    getLastFmError(new Response(JSON.stringify(body), { status }));

  expect(await answer({ scrobbles: {} }, 200)).toBeUndefined();
  expect(await answer({ error: 9, message: 'Invalid session' }, 403)).toEqual({
    code: INVALID_SESSION,
    message: 'Invalid session',
  });
  expect(await answer({ error: '11' }, 200)).toEqual({ code: 11 });
  expect(await getLastFmError(new Response('<html>', { status: 502 }))).toEqual(
    { message: 'HTTP 502' },
  );
});
