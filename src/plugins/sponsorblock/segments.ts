// Segments are an array [ [start, end], … ]
import type { Segment } from './types';

export const sortSegments = (segments: Segment[]) => {
  segments.sort((segment1, segment2) =>
    segment1[0] === segment2[0]
      ? segment1[1] - segment2[1]
      : segment1[0] - segment2[0],
  );

  const compiledSegments: Segment[] = [];
  let currentSegment: Segment | undefined;

  for (const segment of segments) {
    if (!currentSegment) {
      currentSegment = segment;
      continue;
    }

    if (currentSegment[1] < segment[0]) {
      compiledSegments.push(currentSegment);
      currentSegment = segment;
      continue;
    }

    currentSegment[1] = Math.max(currentSegment[1], segment[1]);
  }

  if (currentSegment) {
    compiledSegments.push(currentSegment);
  }

  return compiledSegments;
};

// "Previous" goes back to the start of the song first, where the intro would be
// skipped again. Pressed right after that skip, it means the previous song.
// shortcut: dragging the slider to 0 in those 5 seconds counts as "Previous" too, tell them apart if that bothers anyone
export const isPreviousAfterIntro = (
  intro: Segment,
  from: number,
  to: number,
) => to < 1 && from >= intro[1] && from < intro[1] + 5;
