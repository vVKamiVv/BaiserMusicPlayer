// Call the result about once a second with the id of the song that is playing if
// it is disliked, else undefined. A song has to be disliked on two checks in a
// row, so the short moment in which the next song still shows the last one's
// dislike skips nothing. A song that stays (end of the queue) is skipped once.
export const createSkipper = (skip: () => void) => {
  let last: string | undefined;
  let skipped: string | undefined;

  return (dislikedId: string | undefined) => {
    if (!dislikedId) {
      skipped = undefined;
    } else if (dislikedId === last && dislikedId !== skipped) {
      skipped = dislikedId;
      skip();
    }
    last = dislikedId;
  };
};
