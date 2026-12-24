// The themes from BMP's theme editor: their values, and the CSS made of them.
// The values stand in a comment at the top of the file, which anyone can change
// by hand, so nothing goes into the CSS unchecked.
import Color from 'color';

export const colors = [
  'background',
  'surface',
  'accent',
  'text',
  'quiet',
] as const;

export type ThemeValues = Record<(typeof colors)[number], string> & {
  /** Of the corners, in pixels */
  radius: number;
  /** Empty for the fonts of YouTube Music */
  font: string;
  /** How much of the background colour lies over the picture, in percent */
  dim: number;
  /** Of the picture, in pixels */
  blur: number;
};

/** The highest values. The lowest is always 0 */
export const limits = { radius: 24, dim: 100, blur: 40 };

/** What a new theme can start from */
export const presets = {
  dark: {
    background: '#0f0f0f',
    surface: '#212121',
    accent: '#ff0033',
    text: '#f1f1f1',
    quiet: '#aaaaaa',
    radius: 8,
    font: '',
    dim: 70,
    blur: 0,
  },
  nocturne: {
    background: '#080a12',
    surface: '#111524',
    accent: '#d92b6b',
    text: '#eef1f8',
    quiet: '#98a2b8',
    radius: 0,
    font: 'Space Grotesk',
    dim: 70,
    blur: 0,
  },
} satisfies Record<string, ThemeValues>;

/** These come with Baiser Nocturne, so they work without being installed */
export const appFonts = ['JetBrains Mono', 'Space Grotesk'];

export const isFontName = (name: string) =>
  /^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,59}$/u.test(name);

/** As a data: URL. Chromium cuts off URLs of more than 2 MB in some places */
export const maxPicture = 2_000_000;

export const isPicture = (data: unknown): data is string =>
  typeof data === 'string' &&
  data.length <= maxPicture &&
  /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(data);

/** Whatever isn't possible gets the value of the dark preset */
export const cleanValues = (given: unknown): ThemeValues => {
  const from = Object(given) as Record<string, unknown>;
  const color = (name: (typeof colors)[number]) => {
    const value = from[name];
    return typeof value === 'string' && /^#[\da-f]{6}$/i.test(value)
      ? value.toLowerCase()
      : presets.dark[name];
  };
  const number = (name: keyof typeof limits) => {
    const value = from[name];
    return typeof value === 'number' && value >= 0 && value <= limits[name]
      ? Math.round(value)
      : presets.dark[name];
  };

  return {
    background: color('background'),
    surface: color('surface'),
    accent: color('accent'),
    text: color('text'),
    quiet: color('quiet'),
    radius: number('radius'),
    font:
      typeof from.font === 'string' && isFontName(from.font) ? from.font : '',
    dim: number('dim'),
    blur: number('blur'),
  };
};

const mark = '/* Made with the theme editor of BMP.';

/** The start of a theme is enough. undefined if it isn't from the editor. */
export const readValues = (css: string) => {
  const text = css.replace(/^\uFEFF/, '');
  if (!text.startsWith(mark)) return undefined;
  try {
    const comment = text.slice(mark.length, text.indexOf('*/'));
    return cleanValues(JSON.parse(comment.slice(comment.indexOf('\n'))));
  } catch {
    return undefined;
  }
};

export const readPicture = (css: string) => {
  const data = /url\("(data:image\/jpeg;base64,[^"]+)"\)/.exec(css)?.[1];
  return isPicture(data) ? data : '';
};

const isReadable = (color: string, under: string) =>
  Color(color).contrast(Color(under)) >= 4.5;

/** "light": YouTube Music has white icons, and Windows white window buttons */
export const findProblems = (values: ThemeValues) => {
  const { background, surface } = values;
  return [
    ...(['text', 'quiet'] as const).filter(
      (name) =>
        !isReadable(values[name], background) ||
        !isReadable(values[name], surface),
    ),
    ...(isReadable('#ffffff', background) ? [] : (['light'] as const)),
  ];
};

/**
 * In parts, so that the editor only has to replace what changes: a font would
 * load anew with every colour, and a picture is large.
 */
export const toCss = (
  values: ThemeValues,
  picture: string,
  /** The rules for every theme, those for a picture, and the CSS with the fonts of the app */
  parts: { base: string; picture: string; fonts: string },
) => {
  const { accent, font } = values;
  const onAccent =
    Color(accent).contrast(Color('#ffffff')) >
    Color(accent).contrast(Color('#000000'))
      ? '#ffffff'
      : '#000000';

  const css = [
    `${mark} Saving it there writes the whole file anew.
${JSON.stringify(values)}
*/
html {
${colors.map((name) => `  --theme-${name}: ${values[name]};`).join('\n')}
  --theme-on-accent: ${onAccent};
  --theme-radius: ${values.radius}px;
}
${parts.base}`,
  ];
  if (font) {
    const faces = appFonts.includes(font)
      ? (parts.fonts.match(/@font-face\s*\{[^}]*\}/g) ?? []).filter((face) =>
          face.includes(font),
        )
      : [];
    // :where, so that every other font rule wins against it
    css.push(`${faces.join('\n')}
body, :where(body *:not(.ytp-caption-window-container *)) {
  font-family: "${font}", Roboto, "Noto Naskh Arabic UI", sans-serif !important;
}`);
  }
  if (picture) {
    css.push(`${parts.picture}
html {
  --theme-dim: ${values.dim}%;
  --theme-blur: ${values.blur}px;
}`);
    css.push(`ytmusic-app-layout::before {
  background: url("${picture}") center / cover;
}`);
  }
  return css;
};
