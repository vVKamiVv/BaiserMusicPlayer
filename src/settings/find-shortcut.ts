import type { Input } from 'electron';

/** Ctrl+F, or Cmd+F on macOS, on every keyboard layout */
export const isFindShortcut = (
  { type, key, code, control, meta, alt, shift }: Input,
  isMac: boolean,
) =>
  type === 'keyDown' &&
  (isMac ? meta && !control : control && !meta) &&
  !alt &&
  !shift &&
  // Other alphabets have another letter on this key
  (key.toLowerCase() === 'f' || (code === 'KeyF' && !/^[a-z]$/i.test(key)));
