import { expect, test } from '@playwright/test';

import { isAllowedFromGuest, isInQueue, isRemoteEvent } from './protocol';

test('a guest can change the queue only when the host allows it', () => {
  for (const type of [
    'CLEAR_QUEUE',
    'ADD_SONGS',
    'REMOVE_SONG',
    'MOVE_SONG',
    'SET_INDEX',
  ] as const) {
    expect(isAllowedFromGuest('host-only', type)).toBe(false);
    expect(isAllowedFromGuest('playlist', type)).toBe(true);
    expect(isAllowedFromGuest('all', type)).toBe(true);
  }
  expect(isAllowedFromGuest('host-only', 'IDENTIFY')).toBe(true);
  expect(isAllowedFromGuest('host-only', 'SYNC_QUEUE')).toBe(true);
});

test('normal events from another peer are accepted', () => {
  const videoList = [{ videoId: 'a', ownerId: 'b' }];
  const profile = { id: 'a', handleId: '@a', name: 'A', thumbnail: '' };
  for (const event of [
    { type: 'CLEAR_QUEUE', payload: null },
    {
      type: 'ADD_SONGS',
      payload: { videoList, index: undefined },
      after: [{ type: 'SET_INDEX', payload: { index: 0 } }],
    },
    { type: 'REMOVE_SONG', payload: { index: 0 }, after: undefined },
    { type: 'MOVE_SONG', payload: { fromIndex: 1, toIndex: 0 } },
    { type: 'IDENTIFY', payload: { profile } },
    { type: 'SYNC_PROFILE', payload: undefined },
    { type: 'SYNC_PROFILE', payload: { profiles: { a: profile } } },
    { type: 'SYNC_QUEUE', payload: undefined },
    { type: 'SYNC_QUEUE', payload: { videoList: [] } },
    { type: 'SYNC_PROGRESS', payload: { progress: 1.5, state: 1, index: -1 } },
    { type: 'PERMISSION', payload: undefined },
    { type: 'PERMISSION', payload: 'all' },
  ])
    expect(isRemoteEvent(event), JSON.stringify(event)).toBe(true);
});

test('unusable or local-only events from another peer are rejected', () => {
  const closed = { type: 'CONNECTION_CLOSED', payload: null };
  for (const event of [
    null,
    'CLEAR_QUEUE',
    { type: 'constructor', payload: {} },
    closed,
    { type: 'CLEAR_QUEUE', payload: null, after: [closed] },
    { type: 'CLEAR_QUEUE', payload: null, after: {} },
    { type: 'SET_INDEX', payload: null },
    { type: 'ADD_SONGS', payload: { videoList: [], index: 0 } },
    { type: 'ADD_SONGS', payload: { videoList: [null] } },
    { type: 'REMOVE_SONG', payload: { index: -1 } },
    { type: 'MOVE_SONG', payload: { fromIndex: 0 } },
    { type: 'IDENTIFY', payload: {} },
    { type: 'SYNC_PROFILE', payload: { profiles: { a: null } } },
    { type: 'SYNC_QUEUE', payload: { videoList: 'a' } },
    { type: 'SYNC_PROGRESS', payload: { progress: NaN } },
    { type: 'SYNC_PROGRESS', payload: { index: -2 } },
    { type: 'PERMISSION', payload: 'admin' },
  ])
    expect(isRemoteEvent(event), JSON.stringify(event)).toBe(false);
});

test('an event with an index outside the queue is recognised', () => {
  const at = (index: number) =>
    [
      { type: 'REMOVE_SONG', payload: { index } },
      { type: 'SET_INDEX', payload: { index } },
      { type: 'SYNC_PROGRESS', payload: { index } },
      { type: 'MOVE_SONG', payload: { fromIndex: index, toIndex: 0 } },
      { type: 'MOVE_SONG', payload: { fromIndex: 0, toIndex: index } },
    ] as const;
  for (const event of at(1)) expect(isInQueue(event, 2)).toBe(true);
  for (const event of at(2)) expect(isInQueue(event, 2)).toBe(false);
  for (const event of at(0)) expect(isInQueue(event)).toBe(false);

  expect(isInQueue({ type: 'SYNC_PROGRESS', payload: { index: -1 } })).toBe(
    true,
  );
  expect(isInQueue({ type: 'SYNC_PROGRESS', payload: undefined })).toBe(true);
  expect(isInQueue({ type: 'CLEAR_QUEUE', payload: null })).toBe(true);
});
