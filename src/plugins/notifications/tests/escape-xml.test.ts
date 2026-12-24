import { expect, test } from '@playwright/test';

import { escapeXml } from '../escape-xml';

test('song names cannot break the XML of a notification', () => {
  expect(escapeXml('Tom & Jerry\'s <"Live">')).toBe(
    'Tom &amp; Jerry&apos;s &lt;&quot;Live&quot;&gt;',
  );
  // Each character once, so a title that shows an entity stays as it is
  expect(escapeXml('&amp;')).toBe('&amp;amp;');
  // Not every song has an artist
  expect(escapeXml(undefined)).toBe('');
});
