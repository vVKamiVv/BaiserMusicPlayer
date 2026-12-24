import * as z from 'zod';

// The service takes about 5000 characters at once
const MAX_LENGTH = 4500;

// Languages of the app that the service knows by another name
const serviceCodes: Record<string, string> = {
  'be-Latn': 'be',
  'fil': 'tl',
  'he': 'iw',
  'kmr': 'ku',
  'nb': 'no',
  'pt': 'pt-PT',
  'pt-BR': 'pt',
};

export const toServiceCode = (language: string) =>
  serviceCodes[language] ?? language;

export const lineKey = (text: string) => text.replace(/\s+/g, ' ').trim();

/** Each line once, without the empty ones and headers such as [Chorus] */
export const linesToTranslate = (texts: string[]) => [
  ...new Set(
    texts.map(lineKey).filter((text) => text && !/^\[.+\]$/.test(text)),
  ),
];

/** As few requests as possible */
export const toBatches = (lines: string[], maxLength = MAX_LENGTH) => {
  const batches: string[][] = [];
  let length = Infinity;
  for (const line of lines) {
    length += line.length + 1;
    if (length > maxLength) {
      batches.push([]);
      length = line.length + 1;
    }
    batches.at(-1)!.push(line);
  }
  return batches;
};

// [[[translated, original, ...], ...], ?, language of the original, ...]
const AnswerSchema = z
  .tuple([
    z.array(z.tuple([z.string().nullish()]).rest(z.unknown())),
    z.unknown(),
    z.string(),
  ])
  .rest(z.unknown());

const baseLanguage = (code: string) => code.split('-')[0].toLowerCase();

/** The translation of each line that has one. Throws if the answer is unclear. */
export const parseAnswer = (
  answer: unknown,
  lines: string[],
  language: string,
): [line: string, translation: string][] => {
  const [sentences, , original] = AnswerSchema.parse(answer);
  if (baseLanguage(original) === baseLanguage(language)) return [];

  const translations = sentences
    .map(([text]) => text ?? '')
    .join('')
    .split('\n');
  if (translations.length !== lines.length) {
    throw new Error(
      `${lines.length} lines came back as ${translations.length}`,
    );
  }

  return lines.flatMap((line, i): [string, string][] => {
    const translation = translations[i].trim();
    return translation && translation.toLowerCase() !== line.toLowerCase()
      ? [[line, translation]]
      : [];
  });
};
