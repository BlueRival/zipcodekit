// Property tests: the files of the Census Bureau, made up by fast-check many times over.

import assert from 'node:assert/strict';
import {
  array,
  assert as check,
  integer,
  property,
  string,
  uint8Array,
} from 'fast-check';
import { describe, it } from 'vitest';
import { readShapes } from '../../builder/shapefile.mts';
import { readPoints } from '../../builder/tables.mts';

async function* streamOf(
  ...chunks: readonly Readonly<Buffer>[]
): AsyncGenerator<Buffer> {
  for (const chunk of chunks) {
    yield await Promise.resolve(chunk);
  }
}

async function countShapes(stream: AsyncIterable<Buffer>): Promise<number> {
  let count = 0;
  for await (const rings of readShapes(stream)) {
    assert.ok(Array.isArray(rings));
    count += 1;
  }
  return count;
}

describe('readShapes', () => {
  it('refuses bytes that are not a shapefile', async () => {
    await check(
      property(uint8Array({ maxLength: 300 }), async bytes => {
        await assert.rejects(
          countShapes(streamOf(Buffer.from(bytes))),
          /not a shapefile/u,
        );
      }),
    );
  });

  it('refuses a file that ends inside a shape', async () => {
    const header = Buffer.alloc(100);
    header.writeInt32BE(9994, 0);
    header.writeInt32LE(5, 32);
    await check(
      property(integer({ min: 1, max: 1000 }), async words => {
        const record = Buffer.alloc(8);
        record.writeInt32BE(words, 4);
        const content = Buffer.alloc(words * 2 - 1);
        await assert.rejects(
          countShapes(streamOf(header, record, content)),
          /ends too early, in shape 1/u,
        );
      }),
    );
  });
});

describe('readPoints', () => {
  const columns = 'GEOID|ALAND|AWATER|INTPTLAT|INTPTLONG';
  const area = integer({ min: 0 });

  it('gives back what the table says', async () => {
    await check(
      property(array(area), integer({ min: -90, max: 90 }), (areas, lat) => {
        const lines = areas.map(
          land => `00601|${String(land)}|7|${String(lat)}|-66.5`,
        );
        assert.deepEqual(
          readPoints([columns, ...lines].join('\n')),
          areas.map(landM2 => ({
            zip: '00601',
            lon: -66.5,
            lat,
            landM2,
            waterM2: 7,
            tags: [],
          })),
        );
      }),
    );
  });

  it('refuses a line of any other text', async () => {
    await check(
      property(string({ minLength: 1 }), text => {
        assert.throws(() => readPoints(`${columns}\n|${text}`), /line 2/u);
      }),
    );
  });
});
