import type { MenuItem } from 'electron';

/** What the settings window needs to know about a menu entry */
export type Entry = Partial<
  Pick<
    MenuItem,
    'id' | 'type' | 'label' | 'checked' | 'enabled' | 'visible' | 'toolTip'
  >
> & { submenu?: { items: Entry[] } };

type Common = {
  /** null for the settings of BMP itself */
  plugin: string | null;
  /** The place in the menu, then in the submenu, and so on. Empty for the plugin's own switch. */
  path: number[];
  /** The names along that path */
  names: string[];
  label: string;
  hint: string;
  disabled: boolean;
  /** Is it in the quick menu? */
  pinned?: boolean;
};

export type Row =
  | (Common & { type: 'switch'; checked: boolean })
  | (Common & { type: 'button' })
  | (Common & {
      type: 'choice';
      options: (Pick<Common, 'path' | 'names' | 'label'> & {
        checked: boolean;
      })[];
    })
  | (Common & { type: 'group'; rows: Row[] });

/** These open our own windows, so they have no place in there */
const ownEntries = ['settings', 'quick-menu'];

/** Turns menu entries into switches, dropdown lists, buttons and groups */
export const toRows = (
  entries: Entry[],
  plugin: string | null = null,
  parent: Pick<Common, 'path' | 'names'> = { path: [], names: [] },
): Row[] => {
  const rows: Row[] = [];
  let choice: Extract<Row, { type: 'choice' }> | undefined;

  entries.forEach((entry, index) => {
    if (entry.type !== 'radio') choice = undefined;
    if (
      entry.visible === false ||
      entry.type === 'separator' ||
      ownEntries.includes(entry.id ?? '')
    ) {
      return;
    }

    const label = entry.label ?? '';
    const path = [...parent.path, index];
    const names = [...parent.names, label];
    const checked = !!entry.checked;
    const common: Common = {
      plugin,
      path,
      names,
      label,
      hint: entry.toolTip ?? '',
      disabled: entry.enabled === false,
    };

    if (entry.type === 'radio') {
      if (!choice) {
        choice = {
          ...common,
          type: 'choice',
          names: parent.names,
          label: '',
          hint: '',
          options: [],
        };
        rows.push(choice);
      }
      choice.options.push({ path, names, label, checked });
      choice.disabled &&= common.disabled;
    } else if (entry.submenu) {
      const inside = toRows(entry.submenu.items, plugin, { path, names });
      const [first] = inside;
      rows.push(
        inside.length === 1 && first.type === 'choice'
          ? { ...common, type: 'choice', options: first.options }
          : { ...common, type: 'group', rows: inside },
      );
    } else if (entry.type === 'checkbox') {
      rows.push({ ...common, type: 'switch', checked });
    } else {
      rows.push({ ...common, type: 'button' });
    }
  });

  return rows;
};

const same = <T>(a: T[], b: T[]) =>
  a.length === b.length && a.every((item, index) => item === b[index]);

/** The entry at a path. The names must still match, since the menu may have changed. */
export const findEntry = <T extends Entry>(
  entries: T[],
  path: number[],
  names: string[],
): T | undefined => {
  let inside: T[] | undefined = entries;
  let entry: T | undefined;
  for (const [depth, index] of path.entries()) {
    entry = inside?.[index];
    if (entry?.label !== names[depth]) return undefined;
    inside = entry?.submenu?.items as T[] | undefined;
  }
  return entry?.enabled === false ? undefined : entry;
};

/** A setting in the quick menu */
export type Pin = Pick<Common, 'plugin' | 'path' | 'names'>;

/** All rows without the groups around them */
export const flatRows = (rows: Row[]): Row[] =>
  rows.flatMap((row) => (row.type === 'group' ? flatRows(row.rows) : [row]));

export const findRow = (rows: Row[], path: number[]) =>
  flatRows(rows).find((row) => same(row.path, path));

/**
 * The row of a pin. An update can move it, and another language or value can
 * change its name ("Skip forward seconds: 5"), so one of the two is enough.
 * But "Remove" of the next artist in a list is not the one that was pinned.
 */
export const findPinned = (rows: Row[], { path, names }: Pin) => {
  const here = findRow(rows, path);
  if (here && same(here.names, names)) return here;
  return (
    flatRows(rows).find((row) => same(row.names, names)) ??
    (here?.names.at(-1) === names.at(-1) ? undefined : here)
  );
};
