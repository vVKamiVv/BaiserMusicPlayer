import { expect, test } from '@playwright/test';

import { findOutput, watchOutputs, type Output } from './unplugged';

const speakers = { deviceId: 's', groupId: 'card', label: 'Speakers (Card)' };
const digital = { deviceId: 'd', groupId: 'card', label: 'Digital (Card)' };
const headphones = { deviceId: 'h', groupId: 'usb', label: 'Headphones' };
const standard = (output: Output) => ({
  ...output,
  deviceId: 'default',
  label: `Default - ${output.label}`,
});

test('knows which device "default" is', () => {
  const all = [standard(speakers), digital, speakers, headphones];
  expect(findOutput('', all)).toBe(speakers);
  expect(findOutput('default', all)).toBe(speakers);
  expect(findOutput('h', all)).toBe(headphones);
  expect(findOutput('gone', all)).toBeUndefined();
  expect(findOutput({ type: 'none' }, all)).toBeUndefined();
  expect(findOutput('', [speakers])).toBeUndefined();
});

test('notices that the device in use is gone', () => {
  const all = [standard(headphones), headphones, speakers];
  const left = [standard(speakers), speakers];

  const standardOne = watchOutputs(all);
  standardOne.noteUse('', 0);
  expect(standardOne.isUnplugged(left, 300)).toBe(true);
  // Only once
  standardOne.noteUse('', 600);
  expect(standardOne.isUnplugged(left, 900)).toBe(false);

  const chosen = watchOutputs([standard(speakers), speakers, headphones]);
  chosen.noteUse('h', 0);
  expect(chosen.isUnplugged(left, 300)).toBe(true);
});

test('notices it when the default changes first', () => {
  const both = [standard(speakers), headphones, speakers];
  const moved = watchOutputs([standard(headphones), headphones, speakers]);
  moved.noteUse('', 0);
  expect(moved.isUnplugged(both, 300)).toBe(false);
  moved.noteUse('', 1000);
  expect(moved.isUnplugged([standard(speakers), speakers], 1300)).toBe(true);

  // Unplugged long after the choice of another device
  const later = watchOutputs([standard(headphones), headphones, speakers]);
  later.noteUse('', 0);
  later.isUnplugged(both, 300);
  later.noteUse('', 60_000);
  expect(later.isUnplugged([standard(speakers), speakers], 60_300)).toBe(false);
});

test('leaves the song alone when something is plugged in or not in use', () => {
  const other = watchOutputs([standard(speakers), speakers, headphones]);
  other.noteUse('', 0);
  expect(other.isUnplugged([standard(speakers), speakers], 300)).toBe(false);

  const added = watchOutputs([standard(speakers), speakers]);
  added.noteUse('', 0);
  expect(
    added.isUnplugged([standard(headphones), headphones, speakers], 300),
  ).toBe(false);

  // Some sound cards swap the speakers for the headphones
  const swapped = watchOutputs([standard(speakers), speakers]);
  swapped.noteUse('', 0);
  expect(swapped.isUnplugged([standard(headphones), headphones], 300)).toBe(
    false,
  );
});
