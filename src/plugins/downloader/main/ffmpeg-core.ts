import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

// This build of FFmpeg has GPL parts and an encoder that is not free, so its
// licences don't allow passing it on with BMP. Its publisher offers it on npm.
const source = 'https://cdn.jsdelivr.net/npm/@ffmpeg.wasm/core-mt@0.12.0/dist/';
const files = {
  'ffmpeg-core.js':
    'c91d79f301e773d62c0aa3f88f27e8dd3ae707593b9df5a48cf34d8f98af41a3',
  'ffmpeg-core.wasm':
    '53a0867b66993154b2ad437e082fa8959ac09dca0316259ec051b3565f09484d',
  'ffmpeg-core.worker.js':
    '694b8f738e0dd27719a77525353f925db5566b3dd468b9d623c17a55810bd97e',
};

/** Downloads what is missing or damaged in the folder. Rejects offline. */
export const fetchFFmpegCore = async (
  folder: string,
  fetch: typeof globalThis.fetch,
  hashes: Record<string, string> = files,
) => {
  await fs.mkdir(folder, { recursive: true });
  // The code is CommonJS, whatever a package.json further up says
  await fs.writeFile(path.join(folder, 'package.json'), '{"type":"commonjs"}');

  for (const [name, hash] of Object.entries(hashes)) {
    const file = path.join(folder, name);
    const isRight = (data: Buffer) =>
      createHash('sha256').update(data).digest('hex') === hash;

    const saved = await fs.readFile(file).catch(() => null);
    if (saved && isRight(saved)) continue;

    const response = await fetch(source + name);
    if (!response.ok) throw new Error(`FFmpeg: ${response.status} ${name}`);
    const data = Buffer.from(await response.arrayBuffer());
    // It runs with the rights of the app, so nothing else may take its place
    if (!isRight(data)) throw new Error(`FFmpeg: unexpected ${name}`);
    await fs.writeFile(file, data);
  }
};
