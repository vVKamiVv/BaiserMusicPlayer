import fs from 'node:fs';
import path from 'node:path';

import { app, ipcMain } from 'electron';

import * as config from '@/config';
import { LoggerPrefix } from '@/utils';

import { commandFromLink } from './protocol-link';
import { isPosition, type LastSong, type Position } from './resume-song';

const SAVE_EVERY_MS = 10_000;

/** On unless switched off: settings from before this option don't have it */
export const continuesSong = () => config.get('options.continueSong') !== false;

/** Remembers where the song is, in a file of its own that is quick to write */
export const setupLastSong = () => {
  const file = path.join(app.getPath('userData'), 'last-position.json');
  let position: Position | undefined;
  let isSaved = true;
  let savedAt = 0;
  // Since BMP has started
  let hasPlayed = false;

  try {
    const saved: unknown = JSON.parse(fs.readFileSync(file, 'utf-8'));
    if (isPosition(saved)) position = saved;
  } catch {
    // Nothing was saved yet, or the file is broken
  }

  const save = () => {
    if (isSaved || !continuesSong()) return;
    isSaved = true;
    savedAt = Date.now();
    try {
      fs.writeFileSync(file, JSON.stringify(position));
    } catch (error) {
      console.warn(LoggerPrefix, 'Could not save the position', error);
    }
  };

  ipcMain.handle('peard:get-last-song', ({ sender }): LastSong | null => {
    if (hasPlayed || !config.get('options.resumeOnStart')) return null;
    const videoId = URL.parse(config.get('url'))?.searchParams.get('v');
    // To start casting, the home page is opened instead
    if (
      !videoId ||
      URL.parse(sender.getURL())?.searchParams.get('v') !== videoId
    ) {
      return null;
    }
    // A link that BMP was opened with comes first
    const [link] = commandFromLink(process.argv) ?? [];
    const isMoved = ['seekTo', 'goForward', 'goBack'].includes(link ?? '');
    return {
      videoId,
      seconds:
        continuesSong() && !isMoved && position?.videoId === videoId
          ? position.seconds
          : 0,
      paused: !link && !!config.get('options.startPaused'),
    };
  });

  ipcMain.on('peard:position-changed', (_, now: unknown, isPaused: unknown) => {
    if (!isPosition(now)) return;
    hasPlayed = true;
    position = { videoId: now.videoId, seconds: now.seconds };
    isSaved = false;
    if (isPaused === true || Date.now() - savedAt >= SAVE_EVERY_MS) save();
  });

  app.on('before-quit', save);
};
