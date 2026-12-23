import { test, expect } from '@playwright/test';
import { createWindow } from 'chamdom';

import {
  keepQueueLoading,
  type NextQueuePart,
} from '../src/providers/queue-loader';

const song = (videoId: string) => ({ playlistPanelVideoRenderer: { videoId } });
const part = (ids: string[], continuation?: string) =>
  ({
    continuationContents: {
      playlistPanelContinuation: {
        contents: ids.map(song),
        continuations: continuation
          ? [{ nextContinuationData: { continuation } }]
          : [],
      },
    },
  }) as unknown as NextQueuePart;

const setup = (
  answer: (tries: number) => Promise<NextQueuePart | undefined>,
  { automixItems = [] as unknown[], playerState = 1 } = {},
) => {
  const listeners: (() => void)[] = [];
  const state = {
    items: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(song) as unknown[],
    automixItems,
    selectedItemIndex: 0,
    hasShownAutoplay: false,
    nextQueueItemId: 8,
  };
  const change = (update: Partial<typeof state>) => {
    Object.assign(state, update);
    listeners.forEach((it) => it());
  };
  const queue = {
    continuation: 'part-2' as string | undefined,
    pendingFetchItemsRequest: {} as object | null,
    store: {
      store: {
        getState: () => ({ queue: state }),
        subscribe: (it: () => void) => listeners.push(it),
        dispatch: ({
          type,
          payload,
        }: {
          type: string;
          payload: { items: unknown[]; automixItems: unknown[] };
        }) =>
          change(
            type === 'ADD_ITEMS'
              ? { items: [...state.items, ...payload.items] }
              : {
                  automixItems: [
                    ...state.automixItems,
                    ...payload.automixItems,
                  ],
                },
          ),
      },
    },
  };

  const { document } = createWindow();
  document.body.innerHTML =
    '<div id="movie_player"></div><div id="queue"></div>';
  let skips = 0;
  Object.assign(document.querySelector('#movie_player')!, {
    getPlayerState: () => playerState,
    nextVideo: () => skips++,
  });
  Object.assign(document.querySelector('#queue')!, { queue });

  const asked: string[] = [];
  keepQueueLoading(
    document,
    (continuation) => {
      asked.push(continuation);
      return answer(asked.length);
    },
    5,
  );
  return { state, change, queue, asked, skips: () => skips };
};

const settle = () => new Promise((resolve) => setTimeout(resolve, 80));

test('loads the next part only near the end of the queue', async () => {
  const it = setup(() => Promise.resolve(part(['i', 'j', 'k', 'l', 'm', 'n'])));
  await settle();
  expect(it.asked).toEqual([]);

  it.change({ selectedItemIndex: 4 });
  await settle();
  expect(it.asked).toEqual(['part-2']);
  expect(it.state.items).toHaveLength(14);
  expect(it.queue.continuation).toBeUndefined();
  expect(it.queue.pendingFetchItemsRequest).toBeNull();
  expect(it.skips()).toBe(0);
});

test('leaves it alone when YTM loads the part itself', async () => {
  let finish = (_: NextQueuePart) => {};
  const it = setup(() => new Promise((resolve) => (finish = resolve)));

  // In time
  it.change({ selectedItemIndex: 5 });
  it.queue.continuation = 'part-3';
  it.change({ items: [...it.state.items, ...'ijklmnop'.split('').map(song)] });
  await settle();
  expect(it.asked).toEqual([]);

  // While our own request is running
  it.change({ selectedItemIndex: 14 });
  await settle();
  expect(it.asked).toEqual(['part-3']);
  it.queue.continuation = undefined;
  finish(part(['q', 'r']));
  await settle();
  expect(it.state.items).toHaveLength(16);
});

test('tries again after errors, then goes on playing', async () => {
  const it = setup(
    (tries) => {
      if (tries === 1) return Promise.reject(new Error('offline'));
      if (tries === 2) return Promise.resolve(undefined);
      return Promise.resolve(part(['i', 'j', 'k', 'l', 'm', 'n'], 'part-3'));
    },
    { playerState: 0 },
  );
  it.change({ selectedItemIndex: 7 });
  // Timers are too coarse on Windows for a fixed time
  await expect.poll(() => it.asked.length).toBe(3);
  await settle();
  expect(it.asked).toEqual(['part-2', 'part-2', 'part-2']);
  expect(it.state.items).toHaveLength(14);
  expect(it.queue.continuation).toBe('part-3');
  expect(it.skips()).toBe(1);
});

test('adds to the autoplay songs when the queue has those', async () => {
  const it = setup(() => Promise.resolve(part(['i', 'j', 'k', 'l', 'm'])), {
    automixItems: [song('x')],
  });
  it.change({ selectedItemIndex: 7 });
  await settle();
  expect(it.state.items).toHaveLength(8);
  expect(it.state.automixItems).toHaveLength(6);
});
