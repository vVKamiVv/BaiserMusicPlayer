/** The pages of the settings window. A plugin that isn't listed goes to "other". */
export const groups = {
  playback: [
    'blocklist',
    'crossfade',
    'disable-autoplay',
    'do-not-track',
    'pause-on-unplug',
    'playback-speed',
    'prefer-song',
    'remember-playback',
    'repeat-part',
    'skip-ai-music',
    'skip-disliked-songs',
    'skip-silences',
    'sleep-timer',
    'sponsorblock',
  ],
  sound: [
    'always-show-volume-slider',
    'audio-compressor',
    'custom-output-device',
    'equalizer',
    'exponential-volume',
    'normalize-volume',
    'precise-volume',
  ],
  video: [
    'captions-selector',
    'quality-changer',
    'synced-lyrics',
    'video-toggle',
    'visualizer',
  ],
  look: [
    'album-color-theme',
    'ambient-mode',
    'blur-nav-bar',
    'clock',
    'in-app-menu',
    'navigation',
    'now-playing',
    'transparent-player',
    'unobtrusive-player',
  ],
  controls: [
    'mini-player',
    'notifications',
    'picture-in-picture',
    'shortcuts',
    'taskbar-mediacontrol',
    'touchbar',
  ],
  library: ['album-actions', 'downloader', 'listening-stats', 'playlist-tools'],
  connections: [
    'amuse',
    'api-server',
    'auth-proxy-adapter',
    'chromecast',
    'discord',
    'lumiastream',
    'music-together',
    'scrobbler',
    'tuna-obs',
  ],
  other: ['dismiss-multidevice-popup', 'performance-improvement'],
} satisfies Record<string, string[]>;

export type GroupId = keyof typeof groups;

export const groupIds = Object.keys(groups) as GroupId[];

export const groupOf = (plugin: string): GroupId =>
  groupIds.find((id) => groups[id].includes(plugin)) ?? 'other';
