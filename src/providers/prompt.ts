import electronPrompt from 'custom-electron-prompt';

import type { BrowserWindow } from 'electron';

/**
 * The window that a question belongs to: the settings window if the option was
 * chosen there. It covers a question of the main window, which stays locked
 * until that is answered.
 */
export const askingWindow = (win: BrowserWindow) =>
  win.getChildWindows().find((child) => child.isFocused()) ?? win;

/** Asks for a value */
const prompt = (async (
  options: Parameters<typeof electronPrompt>[0],
  win?: BrowserWindow,
) => {
  const output: unknown = await electronPrompt(
    options,
    win && askingWindow(win),
  );
  if (options?.type !== 'keybind' || !output) return output;

  // The full stop key comes with quotes, which Electron doesn't accept
  return (output as { value: string; accelerator: string }[]).map(
    ({ value, accelerator }) => ({
      value,
      accelerator: accelerator.replace("'.'", '.'),
    }),
  );
}) as unknown as typeof electronPrompt;

export default prompt;
