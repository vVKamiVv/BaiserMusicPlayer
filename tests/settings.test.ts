import fs from 'node:fs';
import path from 'node:path';

import { expect, test } from '@playwright/test';

import { groupOf, groups } from '../src/settings/groups';
import {
  findEntry,
  findPinned,
  toRows,
  type Entry,
} from '../src/settings/rows';

test('every plugin has a page in the settings window', () => {
  const plugins = fs
    .readdirSync(path.resolve(import.meta.dirname, '../src/plugins'))
    // A few are a single file
    .map((name) => path.parse(name).name)
    .filter((name) => name !== 'utils')
    .sort();
  expect(Object.values(groups).flat().sort()).toEqual(plugins);
  expect(groupOf('equalizer')).toBe('sound');
  expect(groupOf('not-listed-yet')).toBe('other');
});

const radio = (label: string, checked = false): Entry => ({
  type: 'radio',
  label,
  checked,
});
const menu: Entry[] = [
  { id: 'settings', type: 'normal', label: 'Settings…' },
  { type: 'separator' },
  { type: 'checkbox', label: 'On top', checked: true, toolTip: 'Stays there' },
  { type: 'checkbox', label: 'Hidden', visible: false },
  { type: 'normal', label: 'Pick a folder' },
  {
    type: 'submenu',
    label: 'Size',
    submenu: { items: [radio('Small'), radio('Large', true)] },
  },
  {
    type: 'submenu',
    label: 'Tray',
    submenu: {
      items: [
        radio('Off', true),
        radio('On'),
        { type: 'separator' },
        { type: 'checkbox', label: 'Click', enabled: false },
        radio('Second list', true),
      ],
    },
  },
];

test('menu entries become switches, lists, buttons and groups', () => {
  const common = { plugin: 'clock', hint: '', disabled: false };
  expect(toRows(menu, 'clock')).toEqual([
    {
      ...common,
      type: 'switch',
      path: [2],
      names: ['On top'],
      label: 'On top',
      hint: 'Stays there',
      checked: true,
    },
    {
      ...common,
      type: 'button',
      path: [4],
      names: ['Pick a folder'],
      label: 'Pick a folder',
    },
    {
      ...common,
      type: 'choice',
      path: [5],
      names: ['Size'],
      label: 'Size',
      options: [
        {
          path: [5, 0],
          names: ['Size', 'Small'],
          label: 'Small',
          checked: false,
        },
        {
          path: [5, 1],
          names: ['Size', 'Large'],
          label: 'Large',
          checked: true,
        },
      ],
    },
    {
      ...common,
      type: 'group',
      path: [6],
      names: ['Tray'],
      label: 'Tray',
      rows: [
        {
          ...common,
          type: 'choice',
          path: [6, 0],
          names: ['Tray'],
          label: '',
          options: [
            {
              path: [6, 0],
              names: ['Tray', 'Off'],
              label: 'Off',
              checked: true,
            },
            {
              path: [6, 1],
              names: ['Tray', 'On'],
              label: 'On',
              checked: false,
            },
          ],
        },
        {
          ...common,
          type: 'switch',
          path: [6, 3],
          names: ['Tray', 'Click'],
          label: 'Click',
          disabled: true,
          checked: false,
        },
        {
          ...common,
          type: 'choice',
          path: [6, 4],
          names: ['Tray'],
          label: '',
          options: [
            {
              path: [6, 4],
              names: ['Tray', 'Second list'],
              label: 'Second list',
              checked: true,
            },
          ],
        },
      ],
    },
  ]);
});

const artists = (...names: string[]): Entry[] =>
  names.map((label) => ({
    label,
    submenu: { items: [{ type: 'normal', label: 'Remove' }] },
  }));

test('an entry is only found while it is still the same one', () => {
  expect(findEntry(menu, [5, 1], ['Size', 'Large'])?.checked).toBe(true);
  expect(findEntry(menu, [5, 1], ['Size', 'Small'])).toBeUndefined();
  expect(findEntry(menu, [6, 3], ['Tray', 'Click']), 'off').toBeUndefined();
  expect(findEntry(menu, [9, 9, 9], ['Size', 'Large'])).toBeUndefined();
  expect(findEntry(menu, [], [])).toBeUndefined();
  // Another artist took the place of the one whose button was pressed
  const remove = ['First', 'Remove'];
  expect(findEntry(artists('First'), [0, 0], remove)).toBeDefined();
  expect(findEntry(artists('Second'), [0, 0], remove)).toBeUndefined();
});

test('a pin finds its setting after it moved or got another name', () => {
  const find = (entries: Entry[], path: number[], names: string[]) =>
    findPinned(toRows(entries), { plugin: null, path, names })?.names;
  const click = ['Tray', 'Click'];
  expect(find(menu, [6, 3], click)).toEqual(click);
  expect(find(menu, [2], click), 'moved').toEqual(click);
  expect(find(menu, [5], ['Größe']), 'other language').toEqual(['Size']);
  expect(find(menu, [9], ['Gone'])).toBeUndefined();

  const remove = ['First', 'Remove'];
  expect(find(artists('New', 'First'), [0, 0], remove)).toEqual(remove);
  expect(find(artists('Second'), [0, 0], remove)).toBeUndefined();
});
