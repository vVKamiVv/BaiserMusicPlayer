import type { Play } from './play';

export const periods = ['week', 'month', 'year', 'all'] as const;
export type Period = (typeof periods)[number];
export type Unit = 'day' | 'month';

export type Ranked = Play & { plays: number };

const TOP = 50;

/** Midnight, or the first of the month, this many of them earlier */
const startOf = (time: number, unit: Unit, back = 0) => {
  const date = new Date(time);
  return (
    unit === 'day'
      ? new Date(date.getFullYear(), date.getMonth(), date.getDate() - back)
      : new Date(date.getFullYear(), date.getMonth() - back, 1)
  ).getTime();
};

/** The most played first. Each has the details of its newest play. */
const rank = (plays: Play[], keyOf: (play: Play) => string) => {
  const found = new Map<string, Ranked>();
  for (const play of plays) {
    const key = keyOf(play).toLowerCase();
    if (!key) continue;
    const before = found.get(key);
    found.set(key, {
      ...(before && before.start > play.start ? before : play),
      plays: (before?.plays ?? 0) + 1,
      seconds: (before?.seconds ?? 0) + play.seconds,
    });
  }
  return [...found.values()]
    .sort((a, b) => b.plays - a.plays || b.seconds - a.seconds)
    .slice(0, TOP);
};

/** Until today, or until yesterday if nothing was played yet today */
const daysInARow = (plays: Play[], now: number) => {
  const days = new Set(plays.map(({ start }) => startOf(start, 'day')));
  const first = days.has(startOf(now, 'day')) ? 0 : 1;
  let back = first;
  while (days.has(startOf(now, 'day', back))) back++;
  return back - first;
};

const sum = (plays: Play[]) =>
  plays.reduce((total, { seconds }) => total + seconds, 0);

export const summarize = (all: Play[], period: Period, now: number) => {
  const unit: Unit = period === 'week' || period === 'month' ? 'day' : 'month';
  let bars = { week: 7, month: 30, year: 12, all: 12 }[period];
  if (period === 'all' && all.length) {
    const today = new Date(now);
    const first = new Date(
      all.reduce((earliest, { start }) => Math.min(earliest, start), now),
    );
    const months =
      (today.getFullYear() - first.getFullYear()) * 12 +
      today.getMonth() -
      first.getMonth();
    bars = Math.max(bars, months + 1);
  }

  const times = new Map<number, number>();
  for (let back = bars - 1; back >= 0; back--) {
    times.set(startOf(now, unit, back), 0);
  }
  const plays = all.filter(({ start }) => times.has(startOf(start, unit)));
  for (const { start, seconds } of plays) {
    const bar = startOf(start, unit);
    times.set(bar, times.get(bar)! + seconds);
  }

  return {
    unit,
    seconds: sum(plays),
    plays: plays.length,
    daysInARow: daysInARow(all, now),
    bars: [...times].map(([start, seconds]) => ({ start, seconds })),
    // The song and its video have different ids
    songs: rank(plays, ({ title, artist }) => `${title}\n${artist}`),
    artists: rank(plays, ({ artist }) => artist),
  };
};

const cell = (value: string | number) => {
  // Excel would run a title that begins like a formula. In some countries it
  // also begins a new cell after each semicolon
  const text = String(value).replace(/(^|;\s*)(?=[=+\-@\t\r])/g, "$1'");
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

export const toCsv = (plays: Play[]) =>
  // Without the first character, Excel shows other letters than A to Z wrong
  '\uFEFF' +
  [
    ['Start', 'Title', 'Artist', 'Album', 'Seconds', 'Video ID', 'Cover'],
    ...[...plays]
      .sort((a, b) => a.start - b.start)
      .map((play) => [
        new Date(play.start).toISOString(),
        play.title,
        play.artist,
        play.album ?? '',
        Math.round(play.seconds),
        play.videoId,
        play.cover ?? '',
      ]),
  ]
    .map((row) => `${row.map(cell).join(',')}\r\n`)
    .join('');
