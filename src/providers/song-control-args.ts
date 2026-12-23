// Plugins and the API server pass real values, protocol links
// (`baisermusicplayer://seekTo%2030`) pass text. See protocol-handler.ts
export type ArgsType<T> = T | string | string[] | undefined;

const firstArg = <T>(args: ArgsType<T>) =>
  Array.isArray(args) ? args[0] : args;

export const parseNumberFromArgsType = (args: ArgsType<number>) => {
  const value = firstArg(args);
  // Number('') is 0
  if (value === undefined || value === '') return null;

  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

export const parseBooleanFromArgsType = (args: ArgsType<boolean>) => {
  const value = firstArg(args);
  if (value === undefined) return null;

  return typeof value === 'boolean' ? value : value === 'true';
};

export const parseStringFromArgsType = (args: ArgsType<string>) =>
  firstArg(args) ?? null;
