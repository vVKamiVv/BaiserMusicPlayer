import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { expect, test } from '@playwright/test';

import { fetchFFmpegCore } from '../main/ffmpeg-core';

test('FFmpeg is fetched once, repaired, and never replaced by another file', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'bmp-ffmpeg-'));
  const file = path.join(folder, 'core.js');
  const hashes = {
    'core.js': createHash('sha256').update('right').digest('hex'),
  };
  let answer = () => new Response('right');
  let requests = 0;
  const run = () =>
    fetchFFmpegCore(
      folder,
      () => {
        requests++;
        return Promise.resolve(answer());
      },
      hashes,
    );

  try {
    await run();
    await run();
    expect(fs.readFileSync(file, 'utf8')).toBe('right');
    expect(requests).toBe(1);

    fs.writeFileSync(file, 'rig');
    await run();
    expect(fs.readFileSync(file, 'utf8')).toBe('right');

    fs.rmSync(file);
    answer = () => new Response('wrong');
    await expect(run()).rejects.toThrow('unexpected core.js');
    answer = () => new Response('', { status: 503 });
    await expect(run()).rejects.toThrow('503');
    expect(fs.existsSync(file)).toBe(false);
  } finally {
    fs.rmSync(folder, { recursive: true });
  }
});
