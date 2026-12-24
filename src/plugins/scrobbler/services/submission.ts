/** When the song started, in whole seconds since 1970. */
export const getStartTime = (elapsedSeconds = 0, now = Date.now()) => {
  const nowSeconds = now / 1000;
  return Math.floor(nowSeconds - elapsedSeconds);
};

export const INVALID_SESSION = 9;

/** What Last.fm says went wrong: it answers with JSON, usually as HTTP 403. */
export const getLastFmError = async (
  response: Response,
): Promise<{ code?: number; message?: string } | undefined> => {
  const json = (await response.json().catch(() => undefined)) as
    | { error?: number | string; message?: string }
    | undefined;
  if (json?.error) return { code: Number(json.error), message: json.message };
  return response.ok ? undefined : { message: `HTTP ${response.status}` };
};
