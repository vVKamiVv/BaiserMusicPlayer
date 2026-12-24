import { expect, test } from '@playwright/test';

import { commandFromLink, withoutLinks } from '../src/providers/protocol-link';

const command = (link: string) => commandFromLink(['BMP.exe', '--flag', link]);

test('a link holds a command and its values', () => {
  expect(command('baisermusicplayer://next')).toEqual(['next']);
  expect(command('baisermusicplayer://next/')).toEqual(['next']);
  expect(command('baisermusicplayer://seekTo%2030')).toEqual(['seekTo', '30']);
});

test('a badly encoded link does not throw', () => {
  expect(command('baisermusicplayer://%E0%A4%A')).toEqual(['%E0%A4%A']);
});

test('a restart does not run the command of the link again', () => {
  expect(withoutLinks(['--flag', 'baisermusicplayer://pause'])).toEqual([
    '--flag',
  ]);
});

test('no link, no command', () => {
  expect(command('https://music.youtube.com')).toBeUndefined();
});
