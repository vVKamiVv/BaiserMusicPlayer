import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { expect, test } from '@playwright/test';

import { fetchFFmpegCore } from '../main/ffmpeg-core';

test('FFmpeg is fetched once, repaired, and never replaced by another file', async () => {
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'bmp-ffmpeg-'));
  const folder = path.join(parent, 'ffmpeg');
  const file = path.join(folder, 'core.js');
  const right = 'module.exports = "right";';
  const hashes = {
    'core.js': createHash('sha256').update(right).digest('hex'),
  };
  let answer = () => new Response(right);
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
    // The portable version can be inside of any project
    fs.writeFileSync(path.join(parent, 'package.json'), '{"type":"module"}');
    await run();
    await run();
    // Playwright's own loader ignores the package.json
    const load = ['-p', 'require(process.argv[1])', file];
    expect(execFileSync(process.execPath, load, { encoding: 'utf8' })).toBe(
      'right\n',
    );
    expect(requests).toBe(1);

    fs.writeFileSync(file, 'rig');
    await run();
    expect(fs.readFileSync(file, 'utf8')).toBe(right);

    fs.rmSync(file);
    answer = () => new Response('wrong');
    await expect(run()).rejects.toThrow('unexpected core.js');
    answer = () => new Response('', { status: 503 });
    await expect(run()).rejects.toThrow('503');
    expect(fs.existsSync(file)).toBe(false);
  } finally {
    fs.rmSync(parent, { recursive: true });
  }
});
