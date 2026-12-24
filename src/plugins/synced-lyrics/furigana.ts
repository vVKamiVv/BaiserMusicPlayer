export interface RubyPiece {
  text: string;
  /** How the kanji in `text` are read */
  kana?: string;
}

// Characters that no lyrics have, to tell the kana from brackets in a line
export const KANA_START = '\uE000';
export const KANA_END = '\uE001';

const RUBY =
  /<ruby>([^<]*)<rp>\uE000<\/rp><rt>([^<]*)<\/rt><rp>\uE001<\/rp><\/ruby>/;

/**
 * Takes apart what Kuroshiro returns for a line. Null if there is nothing to
 * show above it, or if the text would no longer be that of the line.
 */
export const parseFurigana = (
  html: string,
  line: string,
): RubyPiece[] | null => {
  const pieces: RubyPiece[] = [];
  // Text, kanji, kana, text, kanji, kana, ..., text
  const parts = html.split(RUBY);
  for (let i = 0; i < parts.length; i += 3) {
    if (parts[i]) pieces.push({ text: parts[i] });
    if (i + 2 >= parts.length) break;

    const [text, kana] = [parts[i + 1], parts[i + 2]];
    // Kanji it doesn't know come back as they are
    pieces.push(kana && kana !== text ? { text, kana } : { text });
  }

  return pieces.some((piece) => piece.kana) &&
    pieces.map((piece) => piece.text).join('') === line
    ? pieces
    : null;
};
