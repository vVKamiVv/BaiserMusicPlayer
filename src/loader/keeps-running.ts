import type { PluginDef } from '@/types/plugins';

/**
 * Whether this part of a plugin runs on until the restart after it was switched
 * off. It says that it needs a restart and has no way to stop, so starting it
 * again before that would make it run twice.
 */
export const keepsRunning = (
  plugin: Pick<
    PluginDef<unknown, unknown, unknown>,
    'restartNeeded' | 'backend' | 'preload' | 'renderer'
  >,
  ctx: 'backend' | 'preload' | 'renderer',
) => {
  const part = plugin[ctx];
  return (
    !!plugin.restartNeeded &&
    !!part &&
    (typeof part === 'function' || !(part as { stop?: unknown }).stop)
  );
};
