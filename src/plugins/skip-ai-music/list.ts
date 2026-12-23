import { normalizeArtist, type Artist } from '@/providers/skip-songs';

/** Highest AI score by artist */
export type AiArtists = Map<string, number>;

/** Reads the list from Zoundhub, which changed its format before */
export const readList = (text: string): AiArtists => {
  const { artists } = JSON.parse(text) as { artists?: unknown };
  const found: AiArtists = new Map();
  for (const it of Array.isArray(artists) ? artists : []) {
    const { name, sh_score: score } = (it ?? {}) as Record<string, unknown>;
    if (typeof name !== 'string' || typeof score !== 'number') continue;

    const key = normalizeArtist(name);
    if (key) found.set(key, Math.max(score, found.get(key) ?? 0));
  }
  if (!found.size) throw new Error('No artists in the list');
  return found;
};

export const findAiArtist = (
  names: string[],
  list: AiArtists,
  minScore: number,
  allowed: Artist[],
) => {
  const allowedNames = new Set(
    allowed.map(({ name }) => normalizeArtist(name)),
  );
  const keys = names.map(normalizeArtist);
  if (keys.some((key) => allowedNames.has(key))) return undefined;
  return names[keys.findIndex((key) => (list.get(key) ?? -1) >= minScore)];
};
