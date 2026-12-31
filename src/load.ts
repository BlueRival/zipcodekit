// One load, from the download to the moment the data is live.

import { additionsTo, completed, type Completion } from './complete.ts';
import type { Connector, Load } from './connector.ts';
import { type DataRelease, getFile, getManifest } from './download.ts';
import type { Manifest } from './manifest.ts';
import { getPostalList } from './postal-service.ts';
import { readBatches } from './read-batches.ts';
import type { Part } from './records.ts';

export interface LoadOptions {
  readonly connector: Connector;
  readonly release: DataRelease;
  /** The page of the Postal Service that links to its list of ZIP codes. */
  readonly postalServicePage: string;
  readonly parts: readonly Part[];
  /** Leaves the structure to the person: prepare() is not called. */
  readonly dataOnly: boolean;
  /** An empty folder for the downloads. */
  readonly folder: string;
  readonly report: (line: string) => void;
}

const MEGABYTE = 1e6;

async function getReady({
  connector,
  parts,
  dataOnly,
}: LoadOptions): Promise<void> {
  if (!dataOnly) {
    await connector.prepare(parts);
    return;
  }
  const missing = await connector.plan(parts);
  if (missing.length > 0) {
    throw new Error(
      'The database does not have the structure for this data. "zipcodekit plan" prints what is missing.',
    );
  }
}

async function getFiles(
  { release, parts, folder, report }: LoadOptions,
  manifest: Manifest,
): Promise<ReadonlyMap<Part, string>> {
  const paths = new Map<Part, string>();
  for (const part of parts) {
    const file = manifest.files[part];
    const size = (file.bytes / MEGABYTE).toFixed(1);
    report(`Downloading ${part} of ${String(manifest.year)}, ${size} MB`);
    paths.set(part, await getFile(release, file, folder));
  }
  return paths;
}

async function zipsIn(path: string): Promise<ReadonlySet<string>> {
  const zips = new Set<string>();
  for await (const { records } of readBatches('points', path)) {
    for (const { zip } of records) {
      zips.add(zip);
    }
  }
  return zips;
}

/** What the list of the Postal Service adds. The points are needed to know which ZIPs the data has. */
async function getCompletion(
  options: LoadOptions,
  manifest: Manifest,
  paths: ReadonlyMap<Part, string>,
): Promise<Completion> {
  const { release, postalServicePage, folder, report } = options;
  if (!options.parts.some(part => part !== 'boundaries')) {
    return { list: new Map(), additions: new Map() };
  }
  report('Downloading the list of ZIP codes from the US Postal Service');
  const list = await getPostalList(postalServicePage);
  const known = await zipsIn(
    paths.get('points') ??
      (await getFile(release, manifest.files.points, folder)),
  );
  return { list, additions: additionsTo(known, list) };
}

/** Gives the number of records in the file. */
async function writePart(
  load: Load,
  [part, path]: readonly [Part, string],
  completion: Completion,
): Promise<number> {
  let read = 0;
  for await (const batch of readBatches(part, path)) {
    read += batch.records.length;
    for (const next of completed(batch, completion)) {
      if (next.records.length > 0) {
        await load.write(next);
      }
    }
  }
  return read;
}

async function writeParts(
  load: Load,
  paths: ReadonlyMap<Part, string>,
  {
    connector: { tables },
    manifest,
    completion,
    report,
  }: Pick<LoadOptions, 'connector' | 'report'> & {
    readonly manifest: Manifest;
    readonly completion: Completion;
  },
): Promise<void> {
  for (const [part, path] of paths) {
    const { records } = manifest.files[part];
    report(`Loading ${part} into ${tables[part]}, ${String(records)} records`);
    const written = await writePart(load, [part, path], completion);
    if (written !== records) {
      throw new Error(
        `The file of ${part} has ${String(written)} records, not ${String(records)}.`,
      );
    }
  }
}

/** Loads the parts into the database, all of them or none. Gives the year of the data. */
export async function loadParts(options: LoadOptions): Promise<number> {
  const { connector, release, parts, report } = options;
  await getReady(options);
  const manifest = await getManifest(release);
  const paths = await getFiles(options, manifest);
  const completion = await getCompletion(options, manifest, paths);
  const load = await connector.begin({ year: manifest.year, parts });
  try {
    await writeParts(load, paths, {
      connector,
      manifest,
      completion,
      report,
    });
    await load.commit();
  } catch (caught) {
    // The first failure is the one to report. When the undo fails too, the next load clears up.
    await load.rollback().catch(() => {
      report('The load could not be taken back. The next load removes it.');
    });
    throw caught;
  }
  return manifest.year;
}
