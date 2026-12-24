// Everything the builder does with files: downloads, unpacks, and writes.

import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { createReadStream, createWriteStream, existsSync } from 'node:fs';
import { basename, join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createGzip } from 'node:zlib';
import { z } from 'zod';
import type { Unchecked } from '../.github/scripts/parse.mts';
import type { WrittenFile } from './manifest.mts';

const chunkSchema = z.instanceof(Buffer);

async function* chunksOf(
  stream: AsyncIterable<Unchecked>,
): AsyncGenerator<Buffer> {
  for await (const chunk of stream) {
    yield chunkSchema.parse(chunk);
  }
}

async function measure(
  path: string,
): Promise<{ readonly bytes: number; readonly sha256: string }> {
  const hash = createHash('sha256');
  let bytes = 0;
  for await (const chunk of chunksOf(createReadStream(path))) {
    hash.update(chunk);
    bytes += chunk.length;
  }
  return { bytes, sha256: hash.digest('hex') };
}

/**
 * The path of a source in the folder, downloaded unless it is there. Fails when the file is
 * not the exact one that was named.
 */
export async function getSource(
  source: { readonly url: string; readonly sha256: string },
  folder: string,
): Promise<string> {
  const path = join(folder, basename(new URL(source.url).pathname));
  if (!existsSync(path)) {
    const response = await fetch(source.url);
    if (!response.ok || response.body === null) {
      throw new Error(`${source.url} answered ${String(response.status)}.`);
    }
    await pipeline(Readable.fromWeb(response.body), createWriteStream(path));
  }
  const { sha256 } = await measure(path);
  if (sha256 !== source.sha256) {
    throw new Error(`${path} has SHA-256 ${sha256}, not ${source.sha256}.`);
  }
  return path;
}

// Where macOS and the Linux machines of GitHub have it.
const UNZIP = '/usr/bin/unzip';

/** The bytes of the one file in a ZIP archive whose name ends that way. */
export async function* unpack(
  archive: string,
  ending: string,
): AsyncGenerator<Buffer> {
  const unzip = spawn(UNZIP, ['-p', archive, `*${ending}`], {
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const closed = once(unzip, 'close');
  yield* chunksOf(unzip.stdout);
  await closed;
  if (unzip.exitCode !== 0) {
    throw new Error(`unzip could not read *${ending} from ${archive}.`);
  }
}

/** All bytes of a stream. */
export async function readAll(stream: AsyncIterable<Buffer>): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/** Writes the records as lines of JSON, compressed with gzip. */
export async function writeRecords(
  path: string,
  records: AsyncIterable<object> | Iterable<object>,
): Promise<WrittenFile> {
  let count = 0;
  async function* lines(): AsyncGenerator<string> {
    for await (const record of records) {
      count += 1;
      yield `${JSON.stringify(record)}\n`;
    }
  }
  await pipeline(lines, createGzip(), createWriteStream(path));
  return { file: basename(path), records: count, ...(await measure(path)) };
}
