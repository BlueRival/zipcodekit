// The boundary source: shapes from the .shp file, joined to their ZIPs from the .dbf file.

import assert from 'node:assert/strict';
import { describe, it } from 'vitest';
import type { Ring } from '../../builder/polygons.mts';
import { readColumn, readShapes } from '../../builder/shapefile.mts';

const SQUARE = [0, 0, 0, 1, 1, 1, 1, 0, 0, 0];

// The parts of a shapefile, by the tables of its specification.
function shpHeader(): Buffer {
  const header = Buffer.alloc(100);
  header.writeInt32BE(9994, 0);
  header.writeInt32LE(1000, 28);
  header.writeInt32LE(5, 32);
  return header;
}

function polygonRecord(type: number, parts: readonly number[]): Buffer {
  const content = Buffer.alloc(44 + 4 * parts.length + 8 * SQUARE.length);
  content.writeInt32LE(type, 0);
  content.writeInt32LE(parts.length, 36);
  content.writeInt32LE(SQUARE.length / 2, 40);
  for (const [index, part] of parts.entries()) {
    content.writeInt32LE(part, 44 + 4 * index);
  }
  for (const [index, value] of SQUARE.entries()) {
    content.writeDoubleLE(value, 44 + 4 * parts.length + 8 * index);
  }
  const header = Buffer.alloc(8);
  header.writeInt32BE(1, 0);
  header.writeInt32BE(content.length / 2, 4);
  return Buffer.concat([header, content]);
}

// The file in pieces of a few bytes, as a slow stream gives it.
async function* pieces(
  file: Readonly<Buffer>,
  size: number,
): AsyncGenerator<Buffer> {
  for (let start = 0; start < file.length; start += size) {
    yield await Promise.resolve(file.subarray(start, start + size));
  }
}

async function collect(
  shapes: AsyncIterable<readonly Ring[]>,
): Promise<readonly (readonly Ring[])[]> {
  const all: (readonly Ring[])[] = [];
  for await (const shape of shapes) {
    all.push(shape);
  }
  return all;
}

function dbf(names: readonly string[]): Buffer {
  const header = Buffer.alloc(32 + 32 + 32 + 1);
  header.writeUInt32LE(names.length, 4);
  header.writeUInt16LE(header.length, 8);
  header.writeUInt16LE(1 + 2 + 5, 10);
  header.write('CLASS', 32, 'latin1');
  header.writeUInt8(2, 32 + 16);
  header.write('ZCTA5CE20', 64, 'latin1');
  header.writeUInt8(5, 64 + 16);
  header.writeUInt8(0x0d, 96);
  return Buffer.concat([
    header,
    ...names.map(name => Buffer.from(` B5${name}`, 'latin1')),
  ]);
}

describe('readShapes', () => {
  it('reads each shape, however the stream cuts the file', async () => {
    const file = Buffer.concat([
      shpHeader(),
      polygonRecord(5, [0]),
      polygonRecord(5, [0, 3]),
    ]);
    const shapes = await collect(readShapes(pieces(file, 7)));
    assert.deepEqual(
      shapes.map(rings => rings.map(ring => ring.length)),
      [[5], [3, 2]],
    );
    assert.deepEqual(shapes[0]?.[0]?.[2], [1, 1]);
  });

  it('refuses a file that is not a shapefile of polygons', async () => {
    await assert.rejects(
      collect(readShapes(pieces(Buffer.alloc(100), 100))),
      /not a shapefile of polygons/u,
    );
  });

  it('refuses a shape that is not a polygon', async () => {
    const file = Buffer.concat([shpHeader(), polygonRecord(0, [0])]);
    await assert.rejects(
      collect(readShapes(pieces(file, 64))),
      /Shape 1 has type 0/u,
    );
  });

  it('refuses a file that ends inside a shape', async () => {
    const file = Buffer.concat([shpHeader(), polygonRecord(5, [0])]);
    await assert.rejects(
      collect(readShapes(pieces(file.subarray(0, -1), 64))),
      /ends too early/u,
    );
  });
});

describe('readColumn', () => {
  it('reads one column by its name', () => {
    assert.deepEqual(readColumn(dbf(['81137', '00601']), 'ZCTA5CE20'), [
      '81137',
      '00601',
    ]);
  });

  it('refuses a name the file does not have', () => {
    assert.throws(
      () => readColumn(dbf(['81137']), 'ZCTA5CE10'),
      /no column ZCTA5CE10/u,
    );
  });
});
