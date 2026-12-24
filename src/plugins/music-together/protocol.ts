import type { ConnectionEventUnion } from './connection';
import type { Permission } from './types';

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;
const isIndex = (value: unknown) =>
  Number.isInteger(value) && Number(value) >= 0;
const isOptional = (value: unknown, check: (value: unknown) => boolean) =>
  value === undefined || value === null || check(value);
const isString = (value: unknown) => typeof value === 'string';

const isVideoList = (value: unknown): value is unknown[] =>
  Array.isArray(value) &&
  value.every(
    (it) =>
      isObject(it) && isString(it.videoId) && isOptional(it.ownerId, isString),
  );
const isProfile = (value: unknown) =>
  isObject(value) &&
  isString(value.name) &&
  isOptional(value.id, isString) &&
  isOptional(value.handleId, isString) &&
  isOptional(value.thumbnail, isString);

const isPayload = (type: unknown, payload: unknown): boolean => {
  const data = isObject(payload) ? payload : {};

  switch (type) {
    case 'CLEAR_QUEUE':
      return true;
    case 'ADD_SONGS':
      return (
        isVideoList(data.videoList) &&
        data.videoList.length > 0 &&
        isOptional(data.index, isIndex)
      );
    case 'REMOVE_SONG':
    case 'SET_INDEX':
      return isIndex(data.index);
    case 'MOVE_SONG':
      return isIndex(data.fromIndex) && isIndex(data.toIndex);
    case 'IDENTIFY':
      return isOptional(payload, () => isProfile(data.profile));
    case 'SYNC_PROFILE':
      return isOptional(
        payload,
        () =>
          isObject(data.profiles) &&
          Object.values(data.profiles).every(isProfile),
      );
    case 'SYNC_QUEUE':
      return isOptional(payload, () => isVideoList(data.videoList));
    case 'SYNC_PROGRESS':
      // The index is -1 while nothing is selected
      return (
        isOptional(data.progress, Number.isFinite) &&
        isOptional(data.index, (it) => it === -1 || isIndex(it))
      );
    case 'PERMISSION':
      return isOptional(payload, (it) =>
        ['host-only', 'playlist', 'all'].includes(it as string),
      );
    default:
      // CONNECTION_CLOSED is only for this side to say, so a peer can't send it
      return false;
  }
};

/** Whether data from another peer is an event with a usable payload. */
export const isRemoteEvent = (data: unknown): data is ConnectionEventUnion =>
  isObject(data) &&
  isPayload(data.type, data.payload) &&
  isOptional(
    data.after,
    (after) => Array.isArray(after) && after.every(isRemoteEvent),
  );

const QUEUE_EVENTS: ConnectionEventUnion['type'][] = [
  'CLEAR_QUEUE',
  'ADD_SONGS',
  'REMOVE_SONG',
  'MOVE_SONG',
  'SET_INDEX',
];

/** Whether the host applies this event from a guest. SYNC_PROGRESS has its own levels. */
export const isAllowedFromGuest = (
  permission: Permission,
  type: ConnectionEventUnion['type'],
) => permission !== 'host-only' || !QUEUE_EVENTS.includes(type);

/** Whether every index of this event exists in a queue with that many songs. */
export const isInQueue = (event: ConnectionEventUnion, length = 0) => {
  switch (event.type) {
    case 'REMOVE_SONG':
    case 'SET_INDEX':
      return event.payload.index < length;
    case 'MOVE_SONG':
      return Math.max(event.payload.fromIndex, event.payload.toIndex) < length;
    case 'SYNC_PROGRESS':
      return (event.payload?.index ?? -1) < length;
    default:
      return true;
  }
};
