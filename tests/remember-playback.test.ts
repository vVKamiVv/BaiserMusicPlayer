import { expect, test } from '@playwright/test';

import { keepModes, type Modes } from '../src/plugins/remember-playback/modes';

import type { QueueAPI } from '../src/types/queue';

type Item = {
  playlistPanelVideoRenderer: { videoId: string; selected: boolean };
};

const list = (ids: string, selected = ids[0]): Item[] =>
  [...ids].map((videoId) => ({
    playlistPanelVideoRenderer: { videoId, selected: videoId === selected },
  }));

// Behaves like the parts of YTM's queue that matter here
const setup = (saved: Modes, server: () => Promise<string> | undefined) => {
  const state = {
    isGenerating: true,
    items: [] as Item[],
    shuffleEnabled: false,
    repeatMode: 'NONE',
  };
  const listeners = new Set<() => void>();
  const dispatch = ({ type, payload }: { type: string; payload?: unknown }) => {
    if (type === 'SET_IS_GENERATING') state.isGenerating = payload as boolean;
    if (type === 'SET_SHUFFLE_ENABLED')
      state.shuffleEnabled = payload as boolean;
    if (type === 'SET_REPEAT') state.repeatMode = payload as string;
    if (type === 'ADD_ITEMS') state.items = payload as Item[];
    if (type === 'RESET_SHUFFLE_ITEMS')
      state.items = (payload as { queueItems: Item[] }).queueItems;
    if (type === 'SHUFFLE') {
      const [current] = state.items.splice(payload as number, 1);
      state.items = [current, ...state.items.reverse()];
    }
    if (type === 'SET_INDEX')
      state.items = list(ids(), ids()[payload as number]);
    listeners.forEach((it) => it());
  };
  const ids = () =>
    state.items.map((it) => it.playlistPanelVideoRenderer.videoId).join('');
  const queue = {
    continuation: 'old',
    serverQueueApi: {
      shuffle: async () => ({
        queueItems: list((await server()) ?? ''),
        continuation: 'shuffled',
      }),
    },
    store: {
      store: {
        dispatch,
        getState: () => ({ queue: state }),
        subscribe: (it: () => void) => {
          listeners.add(it);
          return () => listeners.delete(it);
        },
      },
    },
  };

  const saves: Modes[] = [];
  const stop = keepModes(queue as unknown as QueueAPI, saved, (modes) =>
    saves.push(modes),
  );
  const newQueue = (songs: string, selected?: string) => {
    dispatch({ type: 'SET_IS_GENERATING', payload: true });
    dispatch({ type: 'SET_SHUFFLE_ENABLED', payload: false });
    dispatch({ type: 'SET_REPEAT', payload: 'NONE' });
    dispatch({ type: 'ADD_ITEMS', payload: list(songs, selected) });
    dispatch({ type: 'SET_IS_GENERATING', payload: false });
  };
  const current = () =>
    state.items
      .filter((it) => it.playlistPanelVideoRenderer.selected)
      .map((it) => it.playlistPanelVideoRenderer.videoId)
      .join('');
  return { state, queue, dispatch, saves, stop, newQueue, ids, current };
};

test('switches both back on for every new queue and keeps the current song', async () => {
  const it = setup({ shuffle: true, repeat: 'ALL' }, () =>
    Promise.resolve('dbca'),
  );

  for (const [selected, expected] of [
    ['a', 'adbc'],
    ['c', 'cdba'],
  ]) {
    it.newQueue('abcd', selected);
    expect(it.state).toMatchObject({ shuffleEnabled: true, repeatMode: 'ALL' });
    await expect.poll(it.ids).toBe(expected);
    expect(it.current()).toBe(selected);
    expect(it.queue.continuation).toBe('shuffled');
  }
  expect(it.saves).toEqual([]);
});

test('shuffles the loaded songs when the server does not answer', async () => {
  const it = setup({ shuffle: true, repeat: 'NONE' }, () =>
    Promise.reject(new Error('offline')),
  );
  it.newQueue('abcd', 'b');
  await expect.poll(it.ids).toBe('bdca');
  expect(it.queue.continuation).toBe('old');
});

test('saves what the user changes, not what YTM resets', () => {
  const it = setup({ shuffle: false, repeat: 'NONE' }, () => undefined);
  it.newQueue('abcd');
  it.dispatch({ type: 'SET_SHUFFLE_ENABLED', payload: true });
  it.dispatch({ type: 'SET_REPEAT', payload: 'ONE' });
  expect(it.saves).toEqual([
    { shuffle: true, repeat: 'NONE' },
    { shuffle: true, repeat: 'ONE' },
  ]);

  it.newQueue('efgh');
  expect(it.saves).toHaveLength(2);
  expect(it.state).toMatchObject({ shuffleEnabled: true, repeatMode: 'ONE' });

  it.dispatch({ type: 'SET_SHUFFLE_ENABLED', payload: false });
  expect(it.saves.at(-1)).toEqual({ shuffle: false, repeat: 'ONE' });

  it.stop();
  it.dispatch({ type: 'SET_REPEAT', payload: 'NONE' });
  expect(it.saves).toHaveLength(3);
});

test('leaves a queue alone that was replaced or switched back meanwhile', async () => {
  let answer = (_: string) => {};
  const it = setup(
    { shuffle: true, repeat: 'NONE' },
    () => new Promise((resolve) => (answer = resolve)),
  );
  it.newQueue('abcd');
  const late = answer;
  it.newQueue('efgh');
  late('dcba');
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(it.ids()).toBe('efgh');

  it.dispatch({ type: 'SET_SHUFFLE_ENABLED', payload: false });
  answer('hgfe');
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(it.ids()).toBe('efgh');
});
