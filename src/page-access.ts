// What the page may ask of the app. Our own script runs in the same world as
// YouTube's code, so whatever it can do, any script on the page can do too.

const commands = new Set([
  'peard:get-config',
  'peard:get-last-song',
  'peard:set-config',
  'peard:player-api-loaded',
  'peard:play-or-paused',
  'peard:seeked',
  'peard:set-fullscreen',
  // Plugins
  'audio-url',
  'downloader:cancel',
  'downloader:clear-finished',
  'downloader:dismiss',
  'downloader:playback-progress',
  'downloader:renderer-ready',
  'downloader:retry',
  'get-menu',
  'get-menu-by-id',
  'listening-stats:heard',
  'mini-player:time',
  'music-together:prompt',
  'peard:captions-selector',
  'peard:quality-changer',
  'plugin:picture-in-picture-ratio',
  'plugin:toggle-picture-in-picture',
  'skip-ai-music:find',
  'synced-lyrics:mini-lyrics',
  'window-close',
  'window-is-maximized',
  'window-maximize',
  'window-minimize',
  'window-unmaximize',
]);

/** These only follow a click or key press, so a script can't use them by itself */
const commandsAfterClick = new Set([
  'download-playlist-request',
  'download-song',
  'mini-player:open',
  'peard:menu-event',
  'peard:quick-menu',
]);

/** State of the player, and answers to questions of the app */
const reports =
  /^peard:(?:[a-z-]+-changed(?:-supported)?|get-[a-z-]+-response|search-results:\d+)$/;

export const isPageCommand = (channel: unknown, userIsActive: boolean) =>
  typeof channel === 'string' &&
  (commands.has(channel) ||
    reports.test(channel) ||
    (userIsActive && commandsAfterClick.has(channel)));

/** The app's own options that the page can read. It can't change any. */
export const pageOptions = [
  'hideMenu',
  'language',
  'likeButtons',
  'removeUpgradeButton',
  'startingPage',
  'swapLikeButtonsOrder',
] as const;

/** Plugins that save settings from the page. The others only do so from the menu. */
export const pluginsSavingFromPage = new Set([
  'blocklist',
  'captions-selector',
  'custom-output-device',
  'precise-volume',
  'remember-playback',
  'video-toggle',
]);

/**
 * Whether a link that wants a new window belongs in the normal browser. A
 * window of BMP would let that website use these commands too.
 */
export const opensInBrowser = (link: string) => {
  const url = URL.parse(link);
  return (
    !!url &&
    /^https?:$/.test(url.protocol) &&
    (!/(^|\.)(youtube|google)\.com$/.test(url.hostname) ||
      // They wrap links to other websites in these
      /^\/(redirect|url)$/.test(url.pathname))
  );
};
