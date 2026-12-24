import {
  type ProviderName,
  providerNames,
  type ProviderState,
} from './providers';

/**
 * What the mini player shows. The lyrics tab looks for the best source only
 * once it was opened, so this takes the first one that has timed lyrics.
 */
export const getMiniLyrics = (
  lyrics: Record<ProviderName, ProviderState>,
  preferred: (ProviderName | null | undefined)[],
) => {
  const chosen = providerNames.find((name) => lyrics[name].data?.chosen);
  for (const name of [chosen, ...preferred, ...providerNames]) {
    const lines = name && lyrics[name].data?.lines;
    if (lines?.length) {
      return {
        state: 'lines',
        lines: lines.map(({ timeInMs, text }) => ({ timeInMs, text })),
      };
    }
  }

  const searching = providerNames.some(
    (name) => lyrics[name].state === 'fetching',
  );
  return { state: searching ? 'loading' : 'none', lines: [] };
};
