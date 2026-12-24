export const APP_PROTOCOL = 'baisermusicplayer';

const isLink = (arg: string) => arg.startsWith(`${APP_PROTOCOL}://`);

/** For a restart, which would run the command of the link once more */
export const withoutLinks = (args: string[]) =>
  args.filter((arg) => !isLink(arg));

/**
 * The command in a link that BMP was opened with, for example
 * `baisermusicplayer://seekTo 30` as `['seekTo', '30']`
 */
export const commandFromLink = (
  commandLine: string[],
): [string, ...string[]] | undefined => {
  const link = commandLine.find(isLink);
  if (!link) return;

  let command = link.slice(`${APP_PROTOCOL}://`.length).replace(/\/$/, '');
  try {
    command = decodeURIComponent(command);
  } catch {
    // Any page can open such a link, also one that isn't encoded properly
  }
  return command.split(' ') as [string, ...string[]];
};
