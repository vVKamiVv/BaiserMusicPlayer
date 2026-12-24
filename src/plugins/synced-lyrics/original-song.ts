export interface OriginalSong {
  title: string;
  /** Empty when only the title is known */
  artist: string;
}

export interface VideoDetails {
  /** The songs YouTube itself found in the video */
  credits: OriginalSong[];
  description: string;
}

/** Marks a song that was made faster or slower */
const ALTERED =
  /\b(?:night\s?core|day\s?core|(?:sped|speed)[\s-]?up|(?:super|ultra)?\s?slowed(?:\s?down)?)/giu;
// Say something about the video at the end of a title, not about the song
const VIDEO_WORDS =
  /(?:[\s\-–—|~+&/]*\b(?:lyrics?|official|audio|video|mv|hd|hq|4k|reverb|(?:male|female|rock) version|switching vocals|bass boosted)\b)+[\s\-–—|~+&/]*$/iu;
export const FEATURING = /\s[([]?(?:feat|ft|featuring|prod)\b.*$/iu;
export const ARTIST_SEPARATOR =
  /\s*[,&|]\s*|\s+\/\s+|\s+(?:feat|ft|featuring|with|x|vs)\b\.?\s*/iu;
const LINK = /:\/\/|www\.|\.[a-z]+\//iu;
const DASH = /\s+[-–—|~]+\s+/u;

// Labels in front of the names in a description, like "Song: Monster"
const SONG_LABEL =
  /^(?:(?:original )?(?:(?:song|track|music)(?: (?:name|title))?|name|title)|original(?: audio)?|nightcore)$/iu;
const ARTIST_LABEL =
  /^(?:original )?(?:artist|singer|band|(?:song|music|track) (?:is )?by|by)(?:s|\(s\))?$/iu;
const CREDIT_LINE = /^(?:original )?(?:song|music|track) (?:is )?by\s+(.+)$/iu;

// Descriptions can be long, with all lyrics; the credits are at the top or in
// a block below the links
const MAX_LINES = 80;
const MAX_LINE_LENGTH = 120;
// Anyone can add a title of any length to LRCLIB
const MAX_TITLE_LENGTH = 300;

const collapse = (text: string) =>
  text
    .replace(/\s+/gu, ' ')
    .replace(/^[^\p{L}\p{N}#$¿¡'"]+|[\s\-–—|~:.,/]+$/gu, '')
    .trim();

// Also when the text was cut off inside the brackets
const withoutBrackets = (text: string) => {
  const rest = text.replace(/[([{【][^)\]}】]*(?:[)\]}】]|$)/gu, ' ');
  return rest.trim() ? rest : text;
};

export const cleanTitle = (text: string) =>
  collapse(
    withoutBrackets(text.slice(0, MAX_TITLE_LENGTH))
      .replace(FEATURING, '')
      .replace(ALTERED, ' ')
      .replace(VIDEO_WORDS, ' '),
  );

const cleanArtist = (text: string) =>
  collapse(collapse(withoutBrackets(text)).split(ARTIST_SEPARATOR)[0]);

const words = (text: string) =>
  ` ${text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()} `;

const SLOWER = /slow|day/i;

/** The word that says the song was made faster or slower, if there is one */
export const alteredWord = (...titles: (string | undefined)[]) => {
  const found = titles.flatMap((title) => title?.match(ALTERED) ?? []);
  // "Daycore / Anti-Nightcore" is slower
  return found.find((word) => SLOWER.test(word)) ?? found.at(0);
};

export const isSlower = (word: string) => SLOWER.test(word);

export const isAltered = (...titles: (string | undefined)[]) =>
  alteredWord(...titles) !== undefined;

/**
 * The songs a nightcore, sped up or slowed video may be made from, the most
 * likely one first. YouTube's own credits come first, then what the
 * description says, then the video's title.
 */
export const findOriginals = (
  videoTitle: string,
  videoArtist: string,
  { credits, description }: VideoDetails,
): OriginalSong[] => {
  const found = new Map<string, OriginalSong>();
  const add = (rawTitle: string, rawArtist: string) => {
    const title = cleanTitle(rawTitle);
    const artist = cleanArtist(rawArtist);
    if (!title || (rawArtist && !artist) || isAltered(artist)) return;

    const key = words(title) + words(artist);
    if (!found.has(key)) found.set(key, { title, artist });
  };

  const isInVideoTitle = (text: string) => {
    const wanted = words(cleanTitle(text));
    return wanted.trim() !== '' && words(videoTitle).includes(wanted);
  };

  /** "Song - Artist" or "Artist - Song" */
  const addPair = (text: string) => {
    const [first, second] = text
      .replace(/「([^」]*)」/gu, ' - $1 ')
      .split(DASH)
      .filter((part) => cleanTitle(part));
    if (!second) return false;

    const isFirst = isInVideoTitle(first);
    if (isFirst === isInVideoTitle(second)) {
      add(second, first);
      add(first, second);
    } else if (isFirst) add(first, second);
    else add(second, first);
    return true;
  };

  for (const { title, artist } of credits) {
    if (!isAltered(title)) add(title, artist);
  }

  const lines = description
    .split('\n')
    .map((line) => collapse(line))
    .filter((line) => line && line.length <= MAX_LINE_LENGTH)
    .slice(0, MAX_LINES);

  let song: string | undefined;
  let artist: string | undefined;
  for (const line of lines) {
    // Arrows of all kinds stand between the label and the name
    const [, label, value] =
      /^([^:：»›\p{S}]+?)\s*[:：»›\p{S}]+\s*(.+)$/u.exec(line) ?? [];
    if (value && !LINK.test(value)) {
      if (SONG_LABEL.test(label)) song ??= value;
      else if (ARTIST_LABEL.test(label)) artist ??= value;
    }
    artist ??= CREDIT_LINE.exec(line)?.[1];
  }

  if (song && artist) add(song, artist);
  if (song && !addPair(song)) {
    // "Original song: Evanescence" is the artist
    if (!isInVideoTitle(song)) add(videoTitle, song);
  }
  if (artist && !addPair(artist)) add(videoTitle, artist);

  // "Artist - Song" without a label
  for (const line of lines) {
    const parts = line.split(DASH);
    if (parts.length === 2 && parts.filter(isInVideoTitle).length === 1) {
      addPair(line.replace(/^[^:]{1,20}:\s*/u, ''));
    }
  }

  const title = videoTitle.replace(ALTERED, ' ');
  addPair(withoutBrackets(collapse(title)));
  // "Monster (Skillet)", "Monster (ft. Skillet)"
  for (const [, inside] of title.matchAll(/[([]([^)\]]+)[)\]]/gu)) {
    const name = collapse(inside.replace(/^\s*(?:feat|ft|by)\b\.?/iu, ''));
    if (cleanTitle(name)) add(videoTitle, name);
  }
  // The artist's own sped up version, unless this is a channel's name
  if (videoArtist) add(videoTitle, videoArtist);
  add(videoTitle, '');

  return [...found.values()];
};
