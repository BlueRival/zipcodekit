// Builds the data files of one year from the sources in builder/sources.json.
//
//   node builder/build.mts <downloads> <output>
//
// Both folders must exist. A source that is already in <downloads> is not downloaded again.
// The same sources give the same bytes.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseWith } from '../.github/scripts/parse.mts';
import { problems } from './check.mts';
import { getSource, readAll, unpack, writeRecords } from './files.mts';
import {
  type FileName,
  manifestText,
  type SourceName,
  type Sources,
  sourcesSchema,
} from './manifest.mts';
import { toMultiPolygon } from './polygons.mts';
import type { BoundaryRecord, PointRecord } from './records.mts';
import { readColumn, readShapes } from './shapefile.mts';
import { readPlaces, readPoints } from './tables.mts';

const SOURCES = fileURLToPath(new URL('sources.json', import.meta.url));
const ZIP_COLUMN = 'ZCTA5CE20';

async function* readBoundaries(
  archive: string,
  zips: readonly string[],
): AsyncGenerator<BoundaryRecord> {
  let index = 0;
  for await (const rings of readShapes(unpack(archive, '.shp'))) {
    const zip = zips[index];
    if (zip === undefined) {
      throw new Error('There are more shapes than ZIPs.');
    }
    index += 1;
    yield { zip, geometry: toMultiPolygon(rings) };
  }
  if (index !== zips.length) {
    throw new Error('There are fewer shapes than ZIPs.');
  }
}

type Archives = Readonly<Record<SourceName, string>>;

async function getSources(
  { sources }: Sources,
  downloads: string,
): Promise<Archives> {
  const [points, counties, states, boundaries] = await Promise.all([
    getSource(sources.points, downloads),
    getSource(sources.counties, downloads),
    getSource(sources.states, downloads),
    getSource(sources.boundaries, downloads),
  ]);
  return { points, counties, states, boundaries };
}

// The records of the three small files, and the ZIP of each boundary, in memory.
async function readRecords(archives: Archives): Promise<
  ReturnType<typeof readPlaces> & {
    readonly points: readonly PointRecord[];
    readonly zips: readonly string[];
  }
> {
  const points = await readAll(unpack(archives.points, '.txt'));
  const attributes = await readAll(unpack(archives.boundaries, '.dbf'));
  return {
    ...readPlaces(
      readFileSync(archives.counties, 'utf8'),
      readFileSync(archives.states, 'utf8'),
    ),
    points: readPoints(points.toString('utf8')),
    zips: readColumn(attributes, ZIP_COLUMN),
  };
}

async function build(downloads: string, output: string): Promise<void> {
  const sources = parseWith(
    sourcesSchema,
    JSON.parse(readFileSync(SOURCES, 'utf8')),
    'builder/sources.json is not valid',
  );
  const archives = await getSources(sources, downloads);
  const { points, states, counties, zips } = await readRecords(archives);
  const boundaries = zips.map(zip => ({ zip }));
  const wrong = problems(
    { points, states, counties, boundaries },
    sources.expected,
  );
  if (wrong.length > 0) {
    throw new Error(`The data is not complete:\n${wrong.join('\n')}`);
  }
  const path = (name: FileName): string => join(output, `${name}.ndjson.gz`);
  const files = {
    points: await writeRecords(path('points'), points),
    states: await writeRecords(path('states'), states),
    counties: await writeRecords(path('counties'), counties),
    boundaries: await writeRecords(
      path('boundaries'),
      readBoundaries(archives.boundaries, zips),
    ),
  };
  writeFileSync(join(output, 'manifest.json'), manifestText(sources, files));
}

const [downloads, output] = process.argv.slice(2);
if (downloads === undefined || output === undefined) {
  console.error('Usage: node builder/build.mts <downloads> <output>');
  process.exitCode = 1;
} else {
  await build(downloads, output);
}
