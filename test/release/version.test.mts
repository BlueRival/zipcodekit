// Every repository of Zipcode Kit stays at version 0 until its owner says otherwise: CONTRIBUTING.md,
// "Versions". The release queue sets the version, then runs this, so a wrong one is never merged.

import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { z } from 'zod';

it('the version stays at 0', () => {
  const { version } = z
    .object({ version: z.string() })
    .parse(JSON.parse(readFileSync('package.json', 'utf8')));
  expect(version).toMatch(/^0\./u);
});
