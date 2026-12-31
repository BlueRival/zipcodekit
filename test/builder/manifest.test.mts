// The manifest names the list of types as a source only when the build used one.

import assert from 'node:assert/strict';
import { it } from 'vitest';
import { manifestText, sourcesSchema } from '../../builder/manifest.mts';
import sourcesFile from '../../builder/sources.json' with { type: 'json' };
import { manifestSchema } from '../../src/manifest.ts';
import { parseWith } from '../../src/parse.ts';

const all = parseWith(sourcesSchema, sourcesFile, 'sources.json');
const file = {
  file: 'points.ndjson.gz',
  records: 1,
  bytes: 1,
  sha256: 'a'.repeat(64),
};
const files = { points: file, states: file, counties: file, boundaries: file };

it.each([
  { types: undefined, tags: ['addresses'] },
  { types: all.sources.addresses, tags: ['types', 'addresses'] },
])('names the sources of the tags: $tags', ({ types, tags }) => {
  const text = manifestText(
    { ...all, sources: { ...all.sources, types } },
    files,
  );
  const manifest = parseWith(manifestSchema, JSON.parse(text), 'manifest');
  assert.deepEqual(manifest.files.points.fields['tags'], tags);
  assert.equal('types' in manifest.sources, types !== undefined);
});
