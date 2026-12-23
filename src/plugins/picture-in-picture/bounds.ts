import type { Rectangle } from 'electron';

// Any narrower and the buttons of the player bar overlap
export const MIN_WIDTH = 325;

// The mini player in the shape of its picture (ratio = width / height), at the
// wanted place and width as far as that fits on the screen.
// shortcut: counts the window frame as picture, so black bars show without the
// in-app menu; subtract the frame if that setting needs an exact fit
export const getPiPBounds = (
  x: number,
  y: number,
  wantedWidth: number,
  ratio: number,
  area: Rectangle,
): Rectangle => {
  const width = Math.min(
    Math.max(wantedWidth, MIN_WIDTH),
    area.width,
    Math.floor(area.height * ratio),
  );
  const height = Math.round(width / ratio);

  return {
    x: Math.max(area.x, Math.min(x, area.x + area.width - width)),
    y: Math.max(area.y, Math.min(y, area.y + area.height - height)),
    width,
    height,
  };
};
