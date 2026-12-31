// Property tests: each input from outside, made up by fast-check many times over, valid and
// damaged.

import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import {
  array,
  assert as check,
  constantFrom,
  double,
  integer,
  jsonValue,
  property,
  record,
  string,
  stringMatching,
} from 'fast-check';
import { afterAll, beforeAll, describe, it } from 'vitest';
import { runCommand } from '../../src/command.ts';
import { connectorNameSchema } from '../../src/find-connector.ts';
import { manifestSchema } from '../../src/manifest.ts';
import { readBatches } from '../../src/read-batches.ts';
import type { Batch } from '../../src/records.ts';

let folder = '';

beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), 'zipcodekit-'));
});

afterAll(() => {
  rmSync(folder, { recursive: true });
});

async function read(text: string): Promise<Batch['records'][number][]> {
  const path = join(folder, 'states.gz');
  writeFileSync(path, gzipSync(text));
  const records: Batch['records'][number][] = [];
  for await (const batch of readBatches('states', path)) {
    records.push(...batch.records);
  }
  return records;
}

const area = integer({ min: 0, max: 1e13 });
const states = array(
  record({
    zip: stringMatching(/^\d{5}$/u),
    state: stringMatching(/^[A-Z]{2}$/u),
    fips: stringMatching(/^\d{2}$/u),
    name: string({ minLength: 1, maxLength: 100, unit: 'binary' }).filter(
      text => !/\p{Cc}/u.test(text),
    ),
    landM2: area,
    waterM2: area,
  }),
);

describe('a data file', () => {
  it('gives back the records that were written', async () => {
    await check(
      property(states, async records => {
        const text = records.map(each => `${JSON.stringify(each)}\n`).join('');
        assert.deepEqual(
          await read(text),
          records.map(each => ({ ...each })),
        );
      }),
    );
  });

  it('keeps a name that has a line separator of Unicode', async () => {
    const [name, areas] = ['A\u2028B\u2029C', { landM2: 1, waterM2: 0 }];
    const state = { zip: '80001', state: 'CO', fips: '08', name, ...areas };
    const line = JSON.stringify(state);
    assert.deepEqual(await read(`${line}\n${line}`), [state, state]);
  });

  it('is refused when a name has a control character', async () => {
    const areas = { landM2: 1, waterM2: 0 };
    for (const name of ['\u0000', 'Weld\u0000', 'A\nB', '\u0085']) {
      const state = { zip: '80001', state: 'CO', fips: '08', name, ...areas };
      await assert.rejects(
        read(JSON.stringify(state)),
        /no control characters/u,
      );
    }
  });

  it('is refused when a line is any other JSON', async () => {
    await check(
      property(jsonValue(), async value => {
        await assert.rejects(read(`${JSON.stringify(value)}\n`), Error);
      }),
    );
  });
});

describe('a manifest', () => {
  it('is refused, and never throws, when it is any other JSON', async () => {
    await check(
      property(jsonValue(), value => {
        assert.equal(manifestSchema.safeParse(value).success, false);
      }),
    );
  });
});

describe('the name of a connector', () => {
  it('never holds a character that has a meaning in a path', async () => {
    await check(
      property(string(), text => {
        const { success } = connectorNameSchema.safeParse(text);
        assert.ok(!success || !/[^a-z\d-]/u.test(text));
      }),
    );
  });
});

describe('the command line', () => {
  it('loads no connector for words it does not understand', async () => {
    const word = constantFrom(
      'load',
      'plan',
      '--to',
      '--include',
      '--data-only',
      'points',
      '--',
      '',
    );
    await check(
      property(array(word), double(), async (words, number) => {
        const found: string[] = [];
        const args = [...words, String(number)];
        await assert.rejects(
          runCommand({
            args,
            env: { ZIPCODEKIT_URL: 'mock://' },
            version: '1.0.0',
            find: async name => {
              found.push(name);
              return await Promise.reject(new Error('found'));
            },
            release: { url: '', manifestSha256: '' },
            postalServicePage: '',
            folder,
            print: () => {
              assert.fail('nothing to print');
            },
          }),
          Error,
        );
        assert.deepEqual(
          found.filter(name => !/^[a-z]/u.test(name)),
          [],
        );
      }),
    );
  });
});
