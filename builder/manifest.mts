// Which sources a data year is made from, and the manifest of its files.

import { z } from 'zod';
import { type DataFile, type Manifest, sourceSchema } from '../src/manifest.ts';
import {
  type BoundaryRecord,
  type CountyRecord,
  FORMAT,
  type Part,
  type PointRecord,
  type StateRecord,
} from '../src/records.ts';

const count = z.int().min(1);

/** builder/sources.json: the exact files a data year is made from, and what they must hold. */
export const sourcesSchema = z.strictObject({
  year: z.int().min(2020).max(2100),
  /** Counts the releases of the year. */
  revision: count,
  expected: z.strictObject({
    zips: count,
    withArea: count,
    withoutState: z.int().min(0),
    withoutCounty: z.int().min(0),
    inSeveralStates: count,
    inSeveralCounties: count,
  }),
  sources: z.strictObject({
    points: sourceSchema,
    counties: sourceSchema,
    states: sourceSchema,
    boundaries: sourceSchema,
    /** The ZIPs without an area. */
    places: sourceSchema,
    addresses: sourceSchema,
    /** The type of each ZIP. Without it the addresses alone show the type. */
    types: sourceSchema.optional(),
  }),
});

export type Sources = z.output<typeof sourcesSchema>;
export type SourceName = keyof Sources['sources'];

/** A file as it was written. */
export type WrittenFile = Omit<DataFile, 'fields'>;

const POINT = ['points', 'places'] as const;
const AREA = ['counties', 'places'] as const;
const STATE = ['states', 'places'] as const;

// The sources of each field of each file.
const FIELDS = {
  points: {
    zip: POINT,
    lon: POINT,
    lat: POINT,
    landM2: POINT,
    waterM2: POINT,
    tags: ['types', 'addresses'],
  },
  states: {
    zip: AREA,
    state: STATE,
    fips: STATE,
    name: STATE,
    landM2: AREA,
    waterM2: AREA,
  },
  counties: {
    zip: AREA,
    county: AREA,
    name: AREA,
    state: STATE,
    landM2: AREA,
    waterM2: AREA,
  },
  boundaries: { zip: ['boundaries'], geometry: ['boundaries'] },
} as const satisfies {
  points: Record<keyof PointRecord, readonly SourceName[]>;
  states: Record<keyof StateRecord, readonly SourceName[]>;
  counties: Record<keyof CountyRecord, readonly SourceName[]>;
  boundaries: Record<keyof BoundaryRecord, readonly SourceName[]>;
};

/** The text of manifest.json. */
export function manifestText(
  sources: Sources,
  files: Readonly<Record<Part, WrittenFile>>,
): string {
  const { types, ...others } = sources.sources;
  const tags = types === undefined ? ['addresses'] : ['types', 'addresses'];
  const manifest: Manifest = {
    format: FORMAT,
    year: sources.year,
    revision: sources.revision,
    files: {
      points: { ...files.points, fields: { ...FIELDS.points, tags } },
      states: { ...files.states, fields: FIELDS.states },
      counties: { ...files.counties, fields: FIELDS.counties },
      boundaries: { ...files.boundaries, fields: FIELDS.boundaries },
    },
    sources: types === undefined ? others : { ...others, types },
  };
  return `${JSON.stringify(manifest, null, 2)}\n`;
}
