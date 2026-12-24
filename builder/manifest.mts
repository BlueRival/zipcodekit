// What a data release says about itself: its files, and where each field comes from.

import { z } from 'zod';
import {
  type BoundaryRecord,
  type CountyRecord,
  FORMAT,
  type PointRecord,
  type StateRecord,
} from './records.mts';

const MAX_TEXT = 300;

const text = z.string().min(1).max(MAX_TEXT);
const count = z.int().min(1);
const sha256 = z.string().regex(/^[\da-f]{64}$/u);

const sourceSchema = z.strictObject({
  name: text,
  /** The year whose borders the source describes. */
  vintage: z.string().regex(/^\d{4}$/u),
  url: z.url({ protocol: /^https$/u }),
  sha256,
});

/** builder/sources.json: the exact files a data year is made from, and what they must hold. */
export const sourcesSchema = z.strictObject({
  year: z.int().min(2020).max(2100),
  license: text,
  credit: text,
  expected: z.strictObject({
    zips: count,
    inSeveralStates: count,
    inSeveralCounties: count,
  }),
  sources: z.strictObject({
    points: sourceSchema,
    counties: sourceSchema,
    states: sourceSchema,
    boundaries: sourceSchema,
  }),
});

export type Sources = z.output<typeof sourcesSchema>;
export type SourceName = keyof Sources['sources'];

/** The files of a data release. Each can be downloaded alone. */
export type FileName = 'points' | 'states' | 'counties' | 'boundaries';

/** A file as it was written. */
export interface WrittenFile {
  readonly file: string;
  readonly records: number;
  readonly bytes: number;
  readonly sha256: string;
}

// The source of each field of each file.
const FIELDS = {
  points: {
    zip: 'points',
    lon: 'points',
    lat: 'points',
    landM2: 'points',
    waterM2: 'points',
  },
  states: {
    zip: 'counties',
    state: 'states',
    fips: 'states',
    name: 'states',
    landM2: 'counties',
    waterM2: 'counties',
  },
  counties: {
    zip: 'counties',
    county: 'counties',
    name: 'counties',
    state: 'states',
    landM2: 'counties',
    waterM2: 'counties',
  },
  boundaries: { zip: 'boundaries', geometry: 'boundaries' },
} as const satisfies {
  points: Record<keyof PointRecord, SourceName>;
  states: Record<keyof StateRecord, SourceName>;
  counties: Record<keyof CountyRecord, SourceName>;
  boundaries: Record<keyof BoundaryRecord, SourceName>;
};

/** The text of manifest.json. */
export function manifestText(
  sources: Sources,
  files: Readonly<Record<FileName, WrittenFile>>,
): string {
  const { license, credit } = sources;
  const manifest = {
    format: FORMAT,
    year: sources.year,
    files: {
      points: { ...files.points, fields: FIELDS.points },
      states: { ...files.states, fields: FIELDS.states },
      counties: { ...files.counties, fields: FIELDS.counties },
      boundaries: { ...files.boundaries, fields: FIELDS.boundaries },
    },
    sources: Object.fromEntries(
      Object.entries(sources.sources).map(([name, source]) => [
        name,
        { ...source, license, credit },
      ]),
    ),
  };
  return `${JSON.stringify(manifest, null, 2)}\n`;
}
