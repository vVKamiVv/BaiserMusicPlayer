import * as z from 'zod';

export const REVERBS = ['off', 'light', 'strong'] as const;
export type Reverb = (typeof REVERBS)[number];

export const MIN_SPEED = 0.07;
export const MAX_SPEED = 16;

const SoundSchema = z.object({
  speed: z.number().min(MIN_SPEED).max(MAX_SPEED),
  /** Set by the presets. The slider leaves the pitch to the plugin's option. */
  pitchFollows: z.boolean(),
  reverb: z.enum(REVERBS),
});
export type Sound = z.infer<typeof SoundSchema>;

export const NORMAL: Sound = { speed: 1, pitchFollows: false, reverb: 'off' };

export const PRESETS = {
  nightcore: { speed: 1.25, pitchFollows: true },
  slowed: { speed: 0.85, pitchFollows: true },
  normal: NORMAL,
} satisfies Record<string, Partial<Sound>>;
export type Preset = keyof typeof PRESETS;

const MAX_SONGS = 500;

/** Video id and sound, the newest song at the end */
const EntrySchema = z.tuple([z.string(), SoundSchema]);
type Entry = z.infer<typeof EntrySchema>;

// Any script on the page can write there, so every entry is checked
const parse = (saved: string | null): Entry[] => {
  try {
    const entries: unknown = JSON.parse(saved ?? '[]');
    return Array.isArray(entries)
      ? entries.filter(
          (entry): entry is Entry => EntrySchema.safeParse(entry).success,
        )
      : [];
  } catch {
    return [];
  }
};

export const isNormal = ({ speed, reverb }: Sound) =>
  speed === NORMAL.speed && reverb === NORMAL.reverb;

export const findSound = (saved: string | null, videoId: string) =>
  parse(saved).find(([id]) => id === videoId)?.[1] ?? NORMAL;

/** The new text to save */
export const withSound = (
  saved: string | null,
  videoId: string,
  sound: Sound,
) => {
  const entries = parse(saved).filter(([id]) => id !== videoId);
  if (!isNormal(sound)) entries.push([videoId, sound]);
  return JSON.stringify(entries.slice(-MAX_SONGS));
};
