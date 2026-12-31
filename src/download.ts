// Downloads the files of a data release. Nothing is used before its checksum was checked: the
// package names the checksum of the manifest, and the manifest those of the files.

import { createHash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { join } from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream } from 'node:stream/web';
import { z } from 'zod';
import { type DataFile, type Manifest, manifestSchema } from './manifest.ts';
import { parseWith } from './parse.ts';

/** A data release: the address of its files, and the checksum of its manifest. */
export interface DataRelease {
  readonly url: string;
  readonly manifestSha256: string;
}

const chunkSchema = z.instanceof(Uint8Array);

export async function request(url: string): Promise<Response> {
  const response = await fetch(url).catch((caught: Error) => {
    throw new Error(`${url} does not answer.`, { cause: caught });
  });
  if (!response.ok) {
    throw new Error(`${url} answered with status ${String(response.status)}.`);
  }
  return response;
}

function check(url: string, found: string, wanted: string): void {
  if (found !== wanted) {
    throw new Error(
      `${url} is damaged: its SHA-256 is ${found}, not ${wanted}.`,
    );
  }
}

/** The manifest of a data release. */
export async function getManifest(release: DataRelease): Promise<Manifest> {
  const url = `${release.url}manifest.json`;
  const text = await (await request(url)).text();
  check(
    url,
    createHash('sha256').update(text).digest('hex'),
    release.manifestSha256,
  );
  return parseWith(manifestSchema, JSON.parse(text), `${url} does not fit`);
}

/** Downloads one file into the folder, and gives its path. */
export async function getFile(
  release: DataRelease,
  file: Readonly<Pick<DataFile, 'file' | 'sha256'>>,
  folder: string,
): Promise<string> {
  const url = `${release.url}${file.file}`;
  const path = join(folder, file.file);
  const { body } = await request(url);
  if (body === null) {
    throw new Error(`${url} is empty.`);
  }
  const stream: ReadableStream = body;
  const hash = createHash('sha256');
  const measure = new Transform({
    transform(chunk, _encoding, done): void {
      const bytes = chunkSchema.parse(chunk);
      hash.update(bytes);
      done(null, bytes);
    },
  });
  await pipeline(stream, measure, createWriteStream(path));
  check(url, hash.digest('hex'), file.sha256);
  return path;
}
