// The data that this version loads, from its GitHub release and the Postal Service: what a reader of the documentation
// gets. The boundaries are a 326 MB download, so only the one that the examples need is here.

import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { additionsTo, completed } from '../../src/complete.ts';
import { DATA_RELEASE } from '../../src/data-release.ts';
import { getFile, getManifest } from '../../src/download.ts';
import type { Batch } from '../../src/index.ts';
import type { Manifest } from '../../src/manifest.ts';
import { parseWith } from '../../src/parse.ts';
import {
  getPostalList,
  POSTAL_SERVICE_PAGE,
} from '../../src/postal-service.ts';
import { readBatches } from '../../src/read-batches.ts';
import {
  type BoundaryRecord,
  type CountyRecord,
  type PointRecord,
  recordSchemas,
  type StateRecord,
} from '../../src/records.ts';

export interface RealData {
  readonly manifest: Manifest;
  readonly points: readonly PointRecord[];
  readonly states: readonly StateRecord[];
  readonly counties: readonly CountyRecord[];
  readonly boundaries: readonly BoundaryRecord[];
}

const DEFAULT_PARTS = ['points', 'states', 'counties'] as const;

async function batchesOf(
  manifest: Manifest,
  part: (typeof DEFAULT_PARTS)[number],
  folder: string,
): Promise<readonly Batch[]> {
  const path = await getFile(DATA_RELEASE, manifest.files[part], folder);
  const batches: Batch[] = [];
  for await (const batch of readBatches(part, path)) {
    batches.push(batch);
  }
  return batches;
}

const boundary = parseWith(
  recordSchemas.boundaries,
  JSON.parse(
    readFileSync(new URL('boundary-80203.json', import.meta.url), 'utf8'),
  ),
  'boundary-80203.json does not fit',
);

/** Downloads the parts of a default load, 2 MB. */
export async function getRealData(): Promise<RealData> {
  const folder = mkdtempSync(join(tmpdir(), 'zipcodekit-'));
  try {
    const manifest = await getManifest(DATA_RELEASE);
    const files = await Promise.all(
      DEFAULT_PARTS.map(async part => await batchesOf(manifest, part, folder)),
    );
    const list = await getPostalList(POSTAL_SERVICE_PAGE);
    const known = new Set(
      files.flat().flatMap(({ records }) => records.map(({ zip }) => zip)),
    );
    const additions = additionsTo(known, list);
    const batches = files
      .flat()
      .flatMap(batch => completed(batch, { list, additions }));
    return {
      manifest,
      points: batches.flatMap(one =>
        one.part === 'points' ? one.records : [],
      ),
      states: batches.flatMap(one =>
        one.part === 'states' ? one.records : [],
      ),
      counties: batches.flatMap(one =>
        one.part === 'counties' ? one.records : [],
      ),
      boundaries: [boundary],
    };
  } finally {
    rmSync(folder, { recursive: true });
  }
}
