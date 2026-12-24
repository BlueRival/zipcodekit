// Reads a shapefile of polygons as a stream. The numbers below are those of the "ESRI
// Shapefile Technical Description" (July 1998), tables 1 and 2 and "Polygon". The attributes
// are in a dBASE file next to it, one record for each shape, in the same order.

import type { Position, Ring } from '../src/records.ts';

/** The bytes of a file that this code only reads. */
export interface Bytes {
  readonly length: number;
  readInt32BE(offset: number): number;
  readInt32LE(offset: number): number;
  readUInt32LE(offset: number): number;
  readUInt16LE(offset: number): number;
  readUInt8(offset: number): number;
  readDoubleLE(offset: number): number;
  toString(encoding: 'latin1', start: number, end: number): string;
}

const FILE_HEADER_BYTES = 100;
const FILE_CODE = 9994;
const SHAPE_TYPE_AT = 32;
const POLYGON = 5;

const RECORD_HEADER_BYTES = 8;
const CONTENT_LENGTH_AT = 4;
// Lengths are counted in words of 16 bits.
const WORD_BYTES = 2;

const PART_COUNT_AT = 36;
const POINT_COUNT_AT = 40;
const PARTS_AT = 44;
const PART_BYTES = 4;
const POINT_BYTES = 16;
const Y_AT = 8;

// Cuts a stream into pieces of the sizes asked for, one after the other.
class Cutter {
  readonly #chunks: AsyncIterator<Buffer>;
  #held: Buffer = Buffer.alloc(0);

  constructor(stream: AsyncIterable<Buffer>) {
    this.#chunks = stream[Symbol.asyncIterator]();
  }

  // The next bytes, or fewer when the stream ends before.
  async take(size: number): Promise<Buffer> {
    const pieces = [this.#held];
    let length = this.#held.length;
    while (length < size) {
      const next = await this.#chunks.next();
      if (next.done === true) {
        break;
      }
      pieces.push(next.value);
      length += next.value.length;
    }
    const all = Buffer.concat(pieces);
    this.#held = all.subarray(size);
    return all.subarray(0, size);
  }
}

function readRings(content: Bytes, shape: number): readonly Ring[] {
  const type = content.readInt32LE(0);
  if (type !== POLYGON) {
    throw new Error(
      `Shape ${String(shape)} has type ${String(type)}, not a polygon.`,
    );
  }
  const partCount = content.readInt32LE(PART_COUNT_AT);
  const pointCount = content.readInt32LE(POINT_COUNT_AT);
  const pointsAt = PARTS_AT + PART_BYTES * partCount;
  const starts = Array.from({ length: partCount }, (_, part) =>
    content.readInt32LE(PARTS_AT + PART_BYTES * part),
  );
  const position = (point: number): Position => [
    content.readDoubleLE(pointsAt + POINT_BYTES * point),
    content.readDoubleLE(pointsAt + POINT_BYTES * point + Y_AT),
  ];
  return starts.map((start, part) =>
    Array.from(
      { length: (starts[part + 1] ?? pointCount) - start },
      (_, point) => position(start + point),
    ),
  );
}

/** The rings of each shape in a .shp file, one shape after the other. */
export async function* readShapes(
  stream: AsyncIterable<Buffer>,
): AsyncGenerator<readonly Ring[]> {
  const cutter = new Cutter(stream);
  const header = await cutter.take(FILE_HEADER_BYTES);
  if (
    header.length < FILE_HEADER_BYTES ||
    header.readInt32BE(0) !== FILE_CODE ||
    header.readInt32LE(SHAPE_TYPE_AT) !== POLYGON
  ) {
    throw new Error('The file is not a shapefile of polygons.');
  }
  for (let shape = 1; ; shape += 1) {
    const recordHeader = await cutter.take(RECORD_HEADER_BYTES);
    if (recordHeader.length === 0) {
      return;
    }
    const size = recordHeader.readInt32BE(CONTENT_LENGTH_AT) * WORD_BYTES;
    const content = await cutter.take(size);
    if (content.length < size) {
      throw new Error(
        `The shapefile ends too early, in shape ${String(shape)}.`,
      );
    }
    yield readRings(content, shape);
  }
}

// The dBASE file: a header of 32 bytes, 32 bytes for each column, a byte that ends the header,
// then the records. Each record starts with a byte that says whether it was deleted.
const DBF_RECORDS_AT = 4;
const DBF_HEADER_LENGTH_AT = 8;
const DBF_RECORD_LENGTH_AT = 10;
const DBF_COLUMN_BYTES = 32;
const DBF_NAME_BYTES = 11;
const DBF_WIDTH_AT = 16;
const DBF_HEADER_END = 0x0d;

function findColumn(
  file: Bytes,
  name: string,
): { readonly offset: number; readonly width: number } {
  let offset = 1;
  for (
    let at = DBF_COLUMN_BYTES;
    file.readUInt8(at) !== DBF_HEADER_END;
    at += DBF_COLUMN_BYTES
  ) {
    const width = file.readUInt8(at + DBF_WIDTH_AT);
    const [found] = file
      .toString('latin1', at, at + DBF_NAME_BYTES)
      .split('\0');
    if (found === name) {
      return { offset, width };
    }
    offset += width;
  }
  throw new Error(`The attribute table has no column ${name}.`);
}

/** The values of one column of a .dbf file, in the order of its records. */
export function readColumn(file: Bytes, name: string): readonly string[] {
  const { offset, width } = findColumn(file, name);
  const first = file.readUInt16LE(DBF_HEADER_LENGTH_AT) + offset;
  const step = file.readUInt16LE(DBF_RECORD_LENGTH_AT);
  return Array.from(
    { length: file.readUInt32LE(DBF_RECORDS_AT) },
    (_, record) => {
      const start = first + step * record;
      return file.toString('latin1', start, start + width).trim();
    },
  );
}
