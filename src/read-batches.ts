// Reads a data file as batches of records, so that no file is ever in memory as a whole.

import { createReadStream } from 'node:fs';
import { createGunzip } from 'node:zlib';
import { z } from 'zod';
import { parseWith, type Unchecked } from './parse.ts';
import { type Batch, type Part, recordSchemas } from './records.ts';

// A batch ends at the first of the two. The largest boundary alone has 1.5 million characters.
const MAX_RECORDS = 1000;
const MAX_CHARACTERS = 4_000_000;

const lists = {
  points: z.array(recordSchemas.points),
  states: z.array(recordSchemas.states),
  counties: z.array(recordSchemas.counties),
  boundaries: z.array(recordSchemas.boundaries),
};

type ToBatch = (values: Unchecked, what: string) => Batch;

const batchOf: Readonly<Record<Part, ToBatch>> = {
  points: (values, what) => ({
    part: 'points',
    records: parseWith(lists.points, values, what),
  }),
  states: (values, what) => ({
    part: 'states',
    records: parseWith(lists.states, values, what),
  }),
  counties: (values, what) => ({
    part: 'counties',
    records: parseWith(lists.counties, values, what),
  }),
  boundaries: (values, what) => ({
    part: 'boundaries',
    records: parseWith(lists.boundaries, values, what),
  }),
};

const toBatch = (part: Part, lines: readonly string[]): Batch =>
  batchOf[part](
    JSON.parse(`[${lines.join(',')}]`),
    `A record of ${part} does not fit`,
  );

const chunkSchema = z.string();

// The lines of a text. Only a newline ends a line: a name may hold the line separators of
// Unicode, which node:readline would cut at.
async function* linesOf(
  chunks: AsyncIterable<Unchecked>,
): AsyncGenerator<string> {
  let started = '';
  for await (const chunk of chunks) {
    for (const [index, piece] of chunkSchema
      .parse(chunk)
      .split('\n')
      .entries()) {
      if (index > 0) {
        yield started;
        started = '';
      }
      started += piece;
    }
  }
  if (started !== '') {
    yield started;
  }
}

/** The records of a data file, in batches. */
export async function* readBatches(
  part: Part,
  path: string,
): AsyncGenerator<Batch> {
  const text = createReadStream(path).pipe(createGunzip()).setEncoding('utf8');
  let lines: string[] = [];
  let characters = 0;
  for await (const line of linesOf(text)) {
    lines.push(line);
    characters += line.length;
    if (lines.length >= MAX_RECORDS || characters >= MAX_CHARACTERS) {
      yield toBatch(part, lines);
      lines = [];
      characters = 0;
    }
  }
  if (lines.length > 0) {
    yield toBatch(part, lines);
  }
}
