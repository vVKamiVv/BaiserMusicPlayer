import { expect, test } from '@playwright/test';

import { largeCover } from './cover';

test('asks for a large cover of a song', () => {
  expect(
    largeCover('https://lh3.googleusercontent.com/a-w1-h1=w544-h544-l90-rj'),
  ).toBe('https://lh3.googleusercontent.com/a-w1-h1=w1200-h1200-l90-rj');
});

test('leaves the picture of a video as it is', () => {
  const picture = 'https://i.ytimg.com/vi/abc=w1/hq720.jpg';
  expect(largeCover(picture)).toBe(picture);
});
