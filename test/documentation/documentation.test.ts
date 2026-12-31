// What the README and the pages of the website say, held against the data that this version
// loads: each example runs and prints what it states, and each record and count is in the data.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  type Client,
  ClientError,
  type Connect,
} from '@zipcodekit/client/src/shared/index.ts';
import {
  blocksOf,
  checkExample,
} from '@zipcodekit/client/test/shared/examples.ts';
import { afterAll, beforeAll, describe, it } from 'vitest';
import { z } from 'zod';
import { getRealData, type RealData } from './real-data.ts';
import { connectToReal } from './real-zips.ts';

const README = 'README.md';
const PAGES = [
  'site/pages/client/page.md',
  'site/pages/databases/page.md',
  'site/pages/overview/examples/loading.md',
  'site/pages/zip-codes/page.md',
];
const DATABASES = [
  'elasticsearch',
  'mariadb',
  'mongodb',
  'mysql',
  'opensearch',
  'postgres',
];

const read = (file: string): string =>
  readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');

const examplesIn = (file: string): readonly string[] =>
  blocksOf(read(file), file === README ? 'ts' : 'javascript');

let data: RealData;
let connect: Connect;
let zips: Client;

beforeAll(async () => {
  data = await getRealData();
  connect = connectToReal(data);
  zips = await connect({ url: 'mock://host' });
});

afterAll(async () => {
  await zips.close();
});

describe('the examples', () => {
  it.each([README, ...PAGES])('print what they state, in %s', async file => {
    const examples = examplesIn(file);
    assert.ok(examples.length > 0);
    for (const code of examples) {
      await checkExample(code, {
        connect,
        ClientError,
        zips,
        url: 'mock://host',
        process: { env: { ZIPCODEKIT_URL: 'mock://host' } },
      });
    }
  });

  it.each([README, ...PAGES])('import what a package has, in %s', file => {
    for (const code of examplesIn(file)) {
      for (const { groups } of code.matchAll(
        /^import \{ (?<names>.*) \} from '@zipcodekit\/(?<database>.*)';$/gmu,
      )) {
        assert.ok(DATABASES.includes(groups?.['database'] ?? ''), code);
        for (const name of (groups?.['names'] ?? '').split(', ')) {
          assert.ok(['connect', 'ClientError'].includes(name), code);
        }
      }
    }
  });

  it('give connect() the names of the load before it', async () => {
    const pairs = read('site/pages/databases/page.md').matchAll(
      /```shell Load with your own names[^\n]*\n(?<load>[^`]*)```\n\n```javascript[^\n]*\n(?<code>[^`]*)```/gu,
    );
    let count = 0;
    for (const { groups } of pairs) {
      const { load = '', code = '' } = groups ?? {};
      const option = (name: string): string | undefined =>
        new RegExp(`--${name} (?<value>\\S+)`, 'u').exec(load)?.groups?.[
          'value'
        ];
      const wanted = {
        database: option('database'),
        schema: option('schema'),
        tables: Object.fromEntries(
          (option('tables') ?? '')
            .split(',')
            .map(pair =>
              z.tuple([z.string(), z.string()]).parse(pair.split('=')),
            ),
        ),
      };
      await checkExample(code, {
        url: 'mock://host',
        connect: ({ database, schema, tables }: Parameters<Connect>[0]) => {
          assert.deepEqual({ database, schema, tables }, wanted);
        },
      });
      count += 1;
    }
    assert.equal(count, DATABASES.length);
  });
});

// How many ZIP codes have more than one of these records.
const inSeveral = (records: readonly { readonly zip: string }[]): number =>
  Object.values(Object.groupBy(records, ({ zip }) => zip)).filter(
    (own = []) => own.length > 1,
  ).length;

const SQUARE_METERS = 1e6;

// Every count that the documentation may state, from the data itself.
function countsOf({ manifest, points, states, counties }: RealData) {
  const tagged = (tag: string): number =>
    points.filter(({ tags }) => tags.join(' ') === tag).length;
  const largest = Math.max(...points.map(({ landM2 }) => landM2));
  return [
    points.length,
    states.length,
    counties.length,
    manifest.files.boundaries.records,
    points.filter(({ landM2, waterM2 }) => landM2 + waterM2 === 0).length,
    points.filter(({ zip }) => zip.startsWith('0')).length,
    inSeveral(states),
    inSeveral(counties),
    tagged('standard'),
    tagged('po-box'),
    tagged('single-organization'),
    points.filter(({ tags }) => tags.includes('military')).length,
    Math.round(largest / SQUARE_METERS),
    // The corners of all outlines, counted on 2026-12-28 in the boundaries of data-2026.2.
    // The boundaries of data-2026.3 are the same.
    51_311_681,
  ];
}

const NOT_FAR = 1.1;

const overviewPages = [
  'site/pages/overview/overview.md',
  'site/pages/overview/page.yaml',
];

describe('the counts', () => {
  it.each([README, ...PAGES, ...overviewPages])(
    'are in the data, in %s',
    file => {
      const counts = countsOf(data).map(count => count.toLocaleString('en-US'));
      const text = read(file);
      const stated =
        text.match(/(?<!more than )\b\d{1,3}(?:,\d{3})+\b/gu) ?? [];
      assert.deepEqual(
        stated.filter(count => !counts.includes(count)),
        [],
      );
      // The Postal Service changes its list, so the text says "more than" for what it changes.
      for (const [, least = ''] of text.matchAll(
        /more than (\d{1,3}(?:,\d{3})+)/gu,
      )) {
        const number = Number(least.replaceAll(',', ''));
        assert.ok(
          countsOf(data).some(
            count => count > number && count < number * NOT_FAR,
          ),
          `more than ${least}`,
        );
      }
    },
  );
});

const recordSchema = z.looseObject({ zip: z.string() });

describe('the records', () => {
  it('are in the data, in README.md', () => {
    const all = [data.points, data.states, data.counties].flat();
    const stated = blocksOf(read(README), 'json').flatMap(block =>
      z
        .union([z.array(recordSchema), recordSchema.transform(one => [one])])
        .parse(JSON.parse(block)),
    );
    assert.ok(stated.length > 0);
    for (const record of stated) {
      const names = Object.keys(record);
      assert.ok(
        all.some(
          one => JSON.stringify(one, names) === JSON.stringify(record, names),
        ),
        JSON.stringify(record),
      );
    }
  });
});
