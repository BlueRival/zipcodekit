// Data files, cut into batches.

import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { afterEach, beforeEach, describe, it } from 'vitest';
import { readBatches } from '../../src/read-batches.ts';
import type { Batch, Part } from '../../src/records.ts';

let folder = '';

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'zipcodekit-'));
});

afterEach(() => {
  rmSync(folder, { recursive: true });
});

async function read(
  part: Part,
  records: readonly object[],
): Promise<readonly Batch[]> {
  const path = join(folder, 'file.gz');
  writeFileSync(
    path,
    gzipSync(records.map(record => `${JSON.stringify(record)}\n`).join('')),
  );
  const batches: Batch[] = [];
  for await (const batch of readBatches(part, path)) {
    batches.push(batch);
  }
  return batches;
}

const point = {
  zip: '80001',
  lon: -105,
  lat: 40,
  landM2: 1,
  waterM2: 0,
  tags: [],
};

describe('readBatches', () => {
  it('ends a batch after a thousand records', async () => {
    const batches = await read(
      'points',
      Array.from({ length: 2001 }, () => point),
    );
    assert.deepEqual(
      batches.map(({ records }) => records.length),
      [1000, 1000, 1],
    );
  });

  it('ends a batch early when its records are large', async () => {
    const ring = Array.from({ length: 300_000 }, () => [-105, 40]);
    const boundary = {
      zip: '80001',
      geometry: { type: 'MultiPolygon', coordinates: [[ring]] },
    };
    const batches = await read('boundaries', [boundary, boundary, boundary]);
    assert.deepEqual(
      batches.map(({ records }) => records.length),
      [2, 1],
    );
  });

  it('gives nothing for an empty file', async () => {
    assert.deepEqual(await read('points', []), []);
  });

  it('refuses a record that does not fit, and says where', async () => {
    await assert.rejects(
      read('points', [point, { ...point, lat: 95 }]),
      /A record of points does not fit[^]*1\.lat/u,
    );
  });
});
