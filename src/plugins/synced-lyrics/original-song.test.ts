import { test, expect } from '@playwright/test';

import { cleanTitle, findOriginals, isAltered } from './original-song';

const first = (title: string, description = '', credits = [] as never[]) =>
  findOriginals(title, '', { credits, description })[0];

test('tells faster and slower versions from normal songs', () => {
  expect(isAltered('Nightcore - Monster')).toBe(true);
  expect(isAltered(undefined, 'Daylight (sped up & reverb)')).toBe(true);
  expect(isAltered('snowfall (Slowed + Reverb)')).toBe(true);
  expect(isAltered('Slow Dancing in the Dark')).toBe(false);
  expect(isAltered('Speed of Sound', '')).toBe(false);
  expect(isAltered('Midnight Core')).toBe(false);
});

test('reads the song and the artist from the description', () => {
  const stressedOut = { title: 'Stressed Out', artist: 'Twenty One Pilots' };
  const demons = { title: 'My Demons', artist: 'Starset' };

  for (const description of [
    '► Music Genre: Indie Pop, Rap\n► Original: Twenty One Pilots - Stressed Out',
    'Enjoy!\n♫ Music: Stressed Out - Twenty One Pilots',
    'Twenty One Pilots - Stressed Out\n❖ Image: https://example.com',
  ]) {
    expect(first('Nightcore - Stressed Out', description)).toEqual(stressedOut);
  }

  for (const description of [
    'Song: My Demons\nArtist: Starset',
    '➥ Song ➼ My Demons\n➥ Artist ➼ Starset\n➥ Audio → Audacity',
    'Original Song : Starset\nCheck the links below!',
    'Original song by Starset.\nEnjoy',
  ]) {
    expect(first('Nightcore - My Demons (Lyrics)', description)).toEqual(
      demons,
    );
  }
});

test("prefers YouTube's credits, unless they name the nightcore itself", () => {
  const description = 'Song: Monster\nArtist: Someone';
  const credits = [
    { title: 'Nightcore - Monster', artist: 'Some Channel' },
    { title: 'Monster (feat. Nobody)', artist: 'Skillet' },
  ];
  expect(
    findOriginals('Nightcore - Monster', '', { credits, description }).slice(
      0,
      2,
    ),
  ).toEqual([
    { title: 'Monster', artist: 'Skillet' },
    { title: 'Monster', artist: 'Someone' },
  ]);
});

test('falls back to the title of the video', () => {
  expect(first('Nightcore - Monster (Skillet)')).toEqual({
    title: 'Monster',
    artist: 'Skillet',
  });
  // Which one is the artist isn't clear, so both are tried
  expect(
    findOriginals('taylor swift - daylight (sped up)', '', {
      credits: [],
      description: '',
    }),
  ).toContainEqual({ title: 'daylight', artist: 'taylor swift' });
  expect(first('Nightcore - Believer')).toEqual({
    title: 'Believer',
    artist: '',
  });
});

test('knows the artist of an official sped up version', () => {
  const none = { credits: [], description: '' };
  expect(
    findOriginals('Escapism. (Sped Up)', 'RAYE & 070 Shake', none),
  ).toEqual([
    { title: 'Escapism', artist: 'RAYE' },
    { title: 'Escapism', artist: '' },
  ]);
  expect(findOriginals('Nightcore - Believer', 'Nightcore Lab', none)).toEqual([
    { title: 'Believer', artist: '' },
  ]);
});

test('keeps names that look like something else', () => {
  expect(cleanTitle('Nightcore - Video Games')).toBe('Video Games');
  expect(cleanTitle('Play With Fire || Lyrics | HD')).toBe('Play With Fire');
  expect(cleanTitle('snowfall slowed + reverb')).toBe('snowfall');

  const description = 'Song: Thunderstruck\nArtist: AC/DC';
  expect(first('Nightcore - Thunderstruck', description)).toEqual({
    title: 'Thunderstruck',
    artist: 'AC/DC',
  });
  expect(
    first('Nightcore - Monster', 'Song: Monster\nArtist: example.com/skillet'),
  ).toEqual({ title: 'Monster', artist: '' });
});
