interface TimedText {
  text: string;
  timeInMs: number;
}

export interface LyricsFileLine extends TimedText {
  words: TimedText[];
}

const ENTRY = /^(\s*)(- +)?(\w+):(?: +(.*))?$/;

const parseText = (value: string): string => {
  if (value.startsWith('"')) {
    try {
      return JSON.parse(value) as string;
    } catch {
      // YAML has more escapes. Only this line goes without word times.
      return '';
    }
  }
  if (/^'.*'$/.test(value)) return value.slice(1, -1).replaceAll("''", "'");
  if (/^['|>&*!]/.test(value)) throw new Error(`Unknown text: ${value}`);
  return value;
};

/**
 * The timed lines of LRCLIB's `lyricsfile`.
 * shortcut: only knows the plain YAML that LRCLIB writes and throws for texts
 * over several lines, use a YAML library if other files turn up.
 */
export const parseLyricsFile = (source: string): LyricsFileLine[] => {
  const lines: LyricsFileLine[] = [];
  let inLines = false;
  let lineColumn: number | undefined;

  for (const row of source.split('\n')) {
    if (!inLines) {
      inLines = /^lines:\s*$/.test(row);
      continue;
    }
    if (!row.trim()) continue;
    // The next part of the file
    if (/^[^\s-]/.test(row)) break;

    const entry = ENTRY.exec(row.trimEnd());
    if (!entry) throw new Error(`Unknown row: ${row}`);
    const [, indent, dash = '', key, value = ''] = entry;

    // A line's entries are all in one column, and those of its words further in
    const column = indent.length + dash.length;
    lineColumn ??= column;
    if (dash) {
      const item = { text: '', timeInMs: NaN };
      if (column === lineColumn) lines.push({ ...item, words: [] });
      else lines.at(-1)?.words.push(item);
    }

    const line = lines.at(-1);
    const item = column === lineColumn ? line : line?.words.at(-1);
    if (!item) continue;
    if (key === 'text') item.text = parseText(value);
    if (key === 'start_ms') item.timeInMs = parseFloat(value);
  }

  return lines;
};
