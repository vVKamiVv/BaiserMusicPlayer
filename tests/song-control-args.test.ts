import { test, expect } from '@playwright/test';

import {
  parseBooleanFromArgsType,
  parseNumberFromArgsType,
  parseStringFromArgsType,
} from '../src/providers/song-control-args';

test('numbers arrive as numbers, or as text from a protocol link', () => {
  expect(parseNumberFromArgsType(30)).toBe(30);
  expect(parseNumberFromArgsType('30')).toBe(30);
  expect(parseNumberFromArgsType(['30'])).toBe(30);
  expect(parseNumberFromArgsType(0)).toBe(0);
});

test('anything that is not a number is ignored', () => {
  for (const args of [undefined, '', 'abc', [], ['']]) {
    expect(parseNumberFromArgsType(args)).toBeNull();
  }
});

test('booleans and text', () => {
  expect(parseBooleanFromArgsType(true)).toBe(true);
  expect(parseBooleanFromArgsType('true')).toBe(true);
  expect(parseBooleanFromArgsType(['false'])).toBe(false);
  expect(parseBooleanFromArgsType(undefined)).toBeNull();

  expect(parseStringFromArgsType('a')).toBe('a');
  expect(parseStringFromArgsType(['a'])).toBe('a');
  expect(parseStringFromArgsType(undefined)).toBeNull();
});
