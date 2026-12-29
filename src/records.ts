// The records of the data files: one line of a file is one of them, as JSON. The builder
// writes them, the command reads them, and a connector stores them. A change that a reader of
// the files would notice raises FORMAT.

import { z } from 'zod';

/** The version of the format of the data files. */
export const FORMAT = 2;

const MAX_NAME = 100;
// The largest numbers are far below these. They stop a damaged file, not a large ZIP.
const MAX_AREA = 1e13;
const MAX_POLYGONS = 100_000;
const MAX_POSITIONS = 10_000_000;
// The last position of a ring is the first one again.
const MIN_POSITIONS = 4;

const zip = z.string().regex(/^\d{5}$/u);
const lon = z.number().min(-180).max(180);
const lat = z.number().min(-90).max(90);
// PostgreSQL cannot hold the character U+0000, and no control character belongs in a name.
const name = z
  .string()
  .min(1)
  .max(MAX_NAME)
  .regex(/^\P{Cc}*$/u, 'no control characters');
const stateLetters = z.string().regex(/^[A-Z]{2}$/u);
// In square meters.
const area = z.int().min(0).max(MAX_AREA);
const areas = { landM2: area, waterM2: area };

/** What is known of the type of a ZIP. The first four are the types, the others the military mail systems. */
export const TAGS = [
  'standard',
  'po-box',
  'single-organization',
  'military',
  'apo',
  'fpo',
  'dpo',
] as const;
export type Tag = (typeof TAGS)[number];

/** The tags a ZIP can have together: one type, or none when the type is not known. */
const TOGETHER: ReadonlySet<string> = new Set([
  '',
  'standard',
  'po-box',
  'single-organization',
  'military',
  'military apo',
  'military fpo',
  'military dpo',
]);

export const tagsSchema = z
  .array(z.enum(TAGS))
  .refine(
    tags => TOGETHER.has(tags.join(' ')),
    'one type, and after military at most one of apo, fpo and dpo',
  )
  .readonly();

const ring = z
  .array(z.tuple([lon, lat]).readonly())
  .min(MIN_POSITIONS)
  .max(MAX_POSITIONS)
  .readonly();

/** The schema of a record of each part of the data. */
export const recordSchemas = {
  /**
   * A point inside the ZIP, in degrees, the size of the ZIP, and its tags. A ZIP without an area
   * has the point of its place, and 0 for its land and its water.
   */
  points: z
    // Format 1 has no tags.
    .strictObject({ zip, lon, lat, ...areas, tags: tagsSchema.default([]) })
    .readonly(),
  /** A state that the ZIP is in, and how much of the ZIP is there. `fips` has two digits. */
  states: z
    .strictObject({
      zip,
      state: stateLetters,
      fips: z.string().regex(/^\d{2}$/u),
      name,
      ...areas,
    })
    .readonly(),
  /** A county that the ZIP is in, and how much of the ZIP is there. `county` has five digits. */
  counties: z
    .strictObject({
      zip,
      county: z.string().regex(/^\d{5}$/u),
      name,
      state: stateLetters,
      ...areas,
    })
    .readonly(),
  /** The area of the ZIP, as GeoJSON: outer rings counterclockwise, holes clockwise. */
  boundaries: z
    .strictObject({
      zip,
      geometry: z
        .strictObject({
          type: z.literal('MultiPolygon'),
          coordinates: z
            .array(z.array(ring).min(1).max(MAX_POLYGONS).readonly())
            .min(1)
            .max(MAX_POLYGONS)
            .readonly(),
        })
        .readonly(),
    })
    .readonly(),
};

/** What the data has. Each part is a file of its own, and can be loaded alone. */
export const PARTS = ['points', 'states', 'counties', 'boundaries'] as const;
export type Part = (typeof PARTS)[number];

export type PointRecord = z.output<typeof recordSchemas.points>;
export type StateRecord = z.output<typeof recordSchemas.states>;
export type CountyRecord = z.output<typeof recordSchemas.counties>;
export type BoundaryRecord = z.output<typeof recordSchemas.boundaries>;
export type MultiPolygon = BoundaryRecord['geometry'];
export type Ring = MultiPolygon['coordinates'][number][number];
export type Position = Ring[number];

/** Records of one part. */
export type Batch =
  | { readonly part: 'points'; readonly records: readonly PointRecord[] }
  | { readonly part: 'states'; readonly records: readonly StateRecord[] }
  | { readonly part: 'counties'; readonly records: readonly CountyRecord[] }
  | {
      readonly part: 'boundaries';
      readonly records: readonly BoundaryRecord[];
    };
