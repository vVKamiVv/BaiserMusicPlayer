import * as z from 'zod';

const LyricsChoiceSchema = z.object({
  /** The entry on LRCLIB */
  id: z.number(),
  /** Set once the user has matched the lines to the song */
  timing: z
    .object({ rate: z.number().positive(), start: z.number() })
    .optional(),
});
export type LyricsChoice = z.infer<typeof LyricsChoiceSchema>;

const storageKey = (videoId: string) => `ytmd-sl-choice-${videoId}`;

/** The lyrics the user picked for this video, if any */
export const getLyricsChoice = (videoId: string): LyricsChoice | null => {
  try {
    const value = localStorage.getItem(storageKey(videoId));
    if (!value) return null;

    const result = LyricsChoiceSchema.safeParse(JSON.parse(value));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
};

export const setLyricsChoice = (
  videoId: string,
  choice: LyricsChoice | null,
) => {
  try {
    if (choice) {
      localStorage.setItem(storageKey(videoId), JSON.stringify(choice));
    } else {
      localStorage.removeItem(storageKey(videoId));
    }
  } catch {
    // Storage unavailable: the choice just won't be remembered
  }
};
