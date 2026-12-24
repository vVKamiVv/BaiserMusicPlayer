import { createBackend } from '@/utils';

import { isVideoId } from './play';
import { finishPlay, hear } from './recorder';
import { closeStats, updateStats } from './window';

// Else the last play is lost, and BMP goes on with only this window
const onClosed = () => {
  finishPlay();
  closeStats();
};

export const backend = createBackend({
  start({ window, ipc }) {
    window.on('closed', onClosed);
    // Windows shuts down
    window.on('session-end', finishPlay);

    ipc.on('listening-stats:heard', (videoId: unknown, position: unknown) => {
      if (!isVideoId(videoId) || !Number.isFinite(position)) return;
      if (hear(videoId, position as number)) updateStats();
    });
  },
  stop({ window }) {
    window.removeListener('closed', onClosed);
    window.removeListener('session-end', finishPlay);
    onClosed();
  },
});
