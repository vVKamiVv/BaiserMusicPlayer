import type { LanguageOptions } from './renderer';
import type { MusicPlayer } from '@/types/music-player';

type CaptionsApi = Pick<
  MusicPlayer,
  'getOption' | 'getPlayerResponse' | 'loadModule' | 'setOption'
>;

const AUTOLOAD_RETRY_MS = 250;
const AUTOLOAD_TRIES = 20;

// YTM's list leaves out automatic captions, so they don't count here either
export const hasCaptions = (api: CaptionsApi) =>
  !!api
    .getPlayerResponse()
    ?.captions?.playerCaptionsTracklistRenderer?.captionTracks?.some(
      (track) => track.kind !== 'asr',
    );

// After a song change YTM renews its captions module, sometimes with an empty
// list. Loading it once more fills the list.
export const getCaptionTracks = (api: CaptionsApi) => {
  const read = () =>
    api.getOption<LanguageOptions[]>('captions', 'tracklist') ?? [];

  const tracks = read();
  if (tracks.length) return tracks;

  api.loadModule('captions');
  return read();
};

// The module may be renewed up to a second after the song change, and forgets
// a language chosen before that, so try until it reports the language.
// Returns a function that stops trying.
export const autoloadCaptions = (api: CaptionsApi, languageCode: string) => {
  let tries = AUTOLOAD_TRIES;
  const timer = setInterval(() => {
    const tracks = getCaptionTracks(api);
    const isMissing =
      tracks.length > 0 &&
      !tracks.some((track) => track.languageCode === languageCode);
    const isChosen =
      api.getOption<LanguageOptions>('captions', 'track')?.languageCode ===
      languageCode;

    if (isMissing || isChosen || --tries === 0) {
      clearInterval(timer);
      return;
    }

    api.setOption('captions', 'track', { languageCode });
  }, AUTOLOAD_RETRY_MS);

  return () => clearInterval(timer);
};
