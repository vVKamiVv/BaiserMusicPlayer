import { expect, test } from '@playwright/test';

import { isFindShortcut } from '../src/settings/find-shortcut';

import type { Input } from 'electron';

const press = (input: Partial<Input>, isMac = false) =>
  isFindShortcut(
    {
      type: 'keyDown',
      key: 'f',
      code: 'KeyF',
      control: !isMac,
      meta: isMac,
      alt: false,
      shift: false,
      ...input,
    } as Input,
    isMac,
  );

test('knows Ctrl+F, or Cmd+F on macOS', () => {
  expect(press({})).toBe(true);
  expect(press({ key: 'F' })).toBe(true);
  expect(press({}, true)).toBe(true);
  expect(press({ control: false })).toBe(false);
  expect(press({ control: true, meta: false }, true)).toBe(false);
  expect(press({ shift: true })).toBe(false);
  // AltGr
  expect(press({ alt: true })).toBe(false);
  expect(press({ type: 'keyUp' })).toBe(false);
});

test('follows the keyboard layout', () => {
  // Russian
  expect(press({ key: 'а' })).toBe(true);
  // Dvorak
  expect(press({ key: 'u' })).toBe(false);
  expect(press({ code: 'KeyY' })).toBe(true);
});
