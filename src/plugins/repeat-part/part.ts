/** In seconds of the song */
export type Part = { start: number; end: number };
/** Where the song was, and when (in ms) */
export type Position = { time: number; at: number };

const MIN_LENGTH = 1;
// The player goes on with the next song shortly before the end of one
const END_MARGIN = 0.5;
// Skip Silences moves in small steps, which don't count as seeking by hand
const MAX_STEP = 1;

export const createPart = (
  first: number,
  second: number,
  duration: number,
): Part => {
  const last = duration - END_MARGIN;
  const start = Math.max(Math.min(first, second, last - MIN_LENGTH), 0);
  const end = Math.min(Math.max(first, second), last);
  return { start, end: Math.max(end, start + MIN_LENGTH) };
};

/** Whether the song has played up to the end, and wasn't moved past it by hand */
export const hasReachedEnd = (
  { end }: Part,
  before: Position,
  now: Position,
  playbackRate: number,
) => {
  const played = ((now.at - before.at) / 1000) * playbackRate;
  return (
    before.time < end &&
    now.time >= end &&
    now.time - before.time <= played + MAX_STEP
  );
};

let repeated: Part | undefined;
let isMarking = false;

/** The start is marked, the end isn't yet */
export const startMarking = () => {
  isMarking = true;
};
export const setRepeatedPart = (part?: Part) => {
  repeated = part;
  isMarking = false;
};
export const getRepeatedPart = () => repeated;

/** Whether the song must not go over to the next one yet */
export const willRepeatPart = (time: number) =>
  // Shortly after the end, it is about to go back
  isMarking || (!!repeated && time < repeated.end + MAX_STEP);
