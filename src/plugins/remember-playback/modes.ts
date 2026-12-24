import { getVideo } from '@/providers/queue-loader';

import type { RepeatMode } from '@/types/datahost-get-state';
import type { QueueAPI } from '@/types/queue';

export type Modes = { shuffle: boolean; repeat: RepeatMode };

// YTM's own shuffle button starts another song. Here the current one goes on
// and only the rest is shuffled.
const shuffleRest = async (queue: QueueAPI, isSameQueue: () => boolean) => {
  const { store } = queue.store;
  store.dispatch({ type: 'SET_SHUFFLE_ENABLED', payload: true });
  if (store.getState().queue.items.length < 2) return;

  // The server also shuffles the songs of a long list that aren't loaded yet
  const shuffled = await queue.serverQueueApi?.shuffle().catch(() => undefined);
  const { items, shuffleEnabled } = store.getState().queue;
  if (!isSameQueue() || !shuffleEnabled) return;

  const index = items.findIndex((item) => getVideo(item)?.selected);
  const current = items[index];
  if (!current) return;

  if (!shuffled?.queueItems?.length) {
    store.dispatch({ type: 'SHUFFLE', payload: index });
    return;
  }

  const rest = shuffled.queueItems.filter(
    (item) => getVideo(item)?.videoId !== getVideo(current)?.videoId,
  );
  queue.continuation = shuffled.continuation;
  store.dispatch({
    type: 'RESET_SHUFFLE_ITEMS',
    payload: { currentItem: current, queueItems: [current, ...rest] },
  });
  // The server marks its own first song as the current one
  store.dispatch({ type: 'SET_INDEX', payload: 0 });
};

// YTM switches shuffle and repeat off for every new queue, so also for every
// playlist, not only after a restart. Returns a function that stops this.
export const keepModes = (
  queue: QueueAPI,
  saved: Modes,
  save: (modes: Modes) => void,
) => {
  const { store } = queue.store;
  const read = (): Modes => {
    const { shuffleEnabled, repeatMode } = store.getState().queue;
    return { shuffle: shuffleEnabled, repeat: repeatMode };
  };

  let last = read();
  // What is already on when the plugin is switched on counts as wanted
  let modes: Modes = {
    shuffle: last.shuffle || saved.shuffle,
    repeat: last.repeat === 'NONE' ? saved.repeat : last.repeat,
  };
  if (modes.shuffle !== saved.shuffle || modes.repeat !== saved.repeat) {
    save(modes);
  }

  let queueNumber = 0;
  let isNewQueue = true;

  const check = () => {
    const { isGenerating, items } = store.getState().queue;
    if (isGenerating || !items.length) {
      if (!isNewQueue) queueNumber++;
      isNewQueue = true;
      return;
    }

    const now = read();
    if (isNewQueue) {
      isNewQueue = false;
      last = now;
      if (now.repeat === 'NONE' && modes.repeat !== 'NONE') {
        store.dispatch({ type: 'SET_REPEAT', payload: modes.repeat });
      }
      if (!now.shuffle && modes.shuffle) {
        const number = queueNumber;
        shuffleRest(queue, () => !isNewQueue && number === queueNumber);
      }
      return;
    }

    const changed = {
      ...(now.shuffle !== last.shuffle && { shuffle: now.shuffle }),
      ...(now.repeat !== last.repeat && { repeat: now.repeat }),
    };
    last = now;
    const next = { ...modes, ...changed };
    if (next.shuffle === modes.shuffle && next.repeat === modes.repeat) return;
    modes = next;
    save(modes);
  };

  const unsubscribe = store.subscribe(check);
  check();
  return () => {
    queueNumber++;
    unsubscribe();
  };
};
