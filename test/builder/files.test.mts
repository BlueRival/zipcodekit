// What the builder reads from disk and writes to it.

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { afterEach, beforeEach, describe, it } from 'vitest';
import { getSource, writeRecords } from '../../builder/files.mts';

const sha256 = (data: Readonly<Buffer> | string): string =>
  createHash('sha256').update(data).digest('hex');

let folder = '';

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'zipcodekit-'));
});

afterEach(() => {
  rmSync(folder, { recursive: true });
});

describe('writeRecords', () => {
  it('writes one line for each record, and measures the file', async () => {
    const path = join(folder, 'points.ndjson.gz');
    const written = await writeRecords(path, [{ zip: '00601' }, { zip: '2' }]);
    const file = readFileSync(path);
    assert.equal(String(gunzipSync(file)), '{"zip":"00601"}\n{"zip":"2"}\n');
    assert.deepEqual(written, {
      file: 'points.ndjson.gz',
      records: 2,
      bytes: file.length,
      sha256: sha256(file),
    });
  });
});

describe('getSource', () => {
  const url = 'https://example.test/folder/table.txt';

  it('takes a file that is already there', async () => {
    writeFileSync(join(folder, 'table.txt'), 'text');
    assert.equal(
      await getSource({ url, sha256: sha256('text') }, folder),
      join(folder, 'table.txt'),
    );
  });

  it('refuses a file that is not the one that was named', async () => {
    writeFileSync(join(folder, 'table.txt'), 'changed');
    await assert.rejects(
      getSource({ url, sha256: sha256('text') }, folder),
      /table\.txt has SHA-256/u,
    );
  });
});
