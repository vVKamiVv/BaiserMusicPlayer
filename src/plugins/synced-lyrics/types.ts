import type { LyricsLanguage } from './lyrics-language';
import type { ProviderName } from './providers';
import type { Timing } from './timing';
import type { SongInfo } from '@/providers/song-info';

export type SyncedLyricsPluginConfig = {
  enabled: boolean;
  preferredProvider?: ProviderName | null;
  preciseTiming: boolean;
  showTimeCodes: boolean;
  defaultTextString: string | string[];
  showLyricsEvenIfInexact: boolean;
  lineEffect: LineEffect;
  romanization: boolean;
  furigana: boolean;
  translation: boolean;
  /** The language of the app if there is none */
  translationLanguage?: string;
  translationSource: TranslationSource;
  wordByWord: boolean;
  textSize: TextSize;
  textAlignment: TextAlignment;
  convertChineseCharacter?:
    | 'simplifiedToTraditional'
    | 'traditionalToSimplified'
    | 'disabled';
};

export type LineLyricsStatus = 'previous' | 'current' | 'upcoming';

export type TimedWord = { timeInMs: number; word: string };

export type LineLyrics = {
  time: string;
  timeInMs: number;
  duration: number;

  text: string;
  /** Together they are the text */
  words?: TimedWord[];
  status: LineLyricsStatus;
};

export type TranslationSource = 'genius-then-google' | 'only-genius';
export type TextSize = 'small' | 'normal' | 'large' | 'very-large';
export type TextAlignment = 'left' | 'center' | 'right';
export type LineEffect = 'fancy' | 'scale' | 'offset' | 'focus';

export interface LyricResult {
  title: string;
  artists: string[];

  lyrics?: string;
  lines?: LineLyrics[];

  /** Detected language of the returned lyrics */
  language?: LyricsLanguage;
  /** Languages found among all matching results */
  languages?: LyricsLanguage[];

  /** Where the lyrics come from, to keep them and to change their timing */
  entry?: { id: number; timing: Timing };
  /** Picked by the user for this video */
  chosen?: boolean;
}

// prettier-ignore
export type SearchSongInfo = Pick<SongInfo, 'title' | 'alternativeTitle' | 'artist' | 'album' | 'songDuration' | 'videoId' | 'tags'>;

export interface LyricProvider {
  name: string;
  baseUrl: string;

  search(songInfo: SearchSongInfo): Promise<LyricResult | null>;
}
