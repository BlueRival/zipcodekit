// The manual fixes of builder/overrides.json: what we found out about single ZIPs. They change
// the records after everything that was downloaded is in them.

import { z } from 'zod';
import {
  type CountyRecord,
  type PointRecord,
  type StateRecord,
  tagsSchema,
} from '../src/records.ts';

const MAX_TEXT = 500;
const zip = z.string().regex(/^\d{5}$/u);

const overrideSchema = z
  .strictObject({
    /** Where a person can check it: a page or a document. */
    source: z.url({ protocol: /^https$/u }),
    /** What is wrong or missing in the downloaded data. */
    reason: z.string().min(1).max(MAX_TEXT),
    tags: tagsSchema.optional(),
    lon: z.number().min(-180).max(180).optional(),
    lat: z.number().min(-90).max(90).optional(),
    /** The ZIP is not in use. Every record of it goes. */
    remove: z.literal(true).optional(),
  })
  .refine(
    ({ lon, lat }) => (lon === undefined) === (lat === undefined),
    'lon and lat go together',
  )
  .refine(
    ({ remove, tags, lon }) =>
      (remove === true) !== (tags !== undefined || lon !== undefined),
    'either remove, or new values',
  )
  .readonly();

/** builder/overrides.json: the fix of each ZIP that has one. */
export const overridesSchema = z.record(zip, overrideSchema).readonly();
export type Overrides = z.output<typeof overridesSchema>;

interface HasZip {
  readonly zip: string;
}

export interface Places {
  readonly points: readonly PointRecord[];
  readonly states: readonly StateRecord[];
  readonly counties: readonly CountyRecord[];
}

const NEW_ZIP: Pick<PointRecord, 'landM2' | 'waterM2' | 'tags'> = {
  landM2: 0,
  waterM2: 0,
  tags: ['standard'],
};

function fixedPoint(
  id: string,
  point: PointRecord | undefined,
  { tags, lon, lat }: Overrides[string],
): PointRecord {
  const place = lon === undefined || lat === undefined ? point : { lon, lat };
  if (place === undefined) {
    throw new Error(
      `overrides.json: ${id} is not in the data. A new ZIP needs lon and lat.`,
    );
  }
  const old = point ?? NEW_ZIP;
  return {
    zip: id,
    lon: place.lon,
    lat: place.lat,
    landM2: old.landM2,
    waterM2: old.waterM2,
    tags: tags ?? old.tags,
  };
}

const byZip = (one: HasZip, other: HasZip): number =>
  Number(one.zip) - Number(other.zip);

/** The records with the fixes in them, sorted by ZIP. A fix that changes nothing is an error: it is out of date. */
export function withOverrides(places: Places, overrides: Overrides): Places {
  const points = new Map(places.points.map(point => [point.zip, point]));
  const removed = new Set<string>();
  for (const [id, override] of Object.entries(overrides)) {
    const point = points.get(id);
    if (override.remove === true) {
      if (!points.delete(id)) {
        throw new Error(`overrides.json: ${id} is not in the data.`);
      }
      removed.add(id);
    } else {
      const fixed = fixedPoint(id, point, override);
      if (JSON.stringify(fixed) === JSON.stringify(point)) {
        throw new Error(`overrides.json: ${id} changes nothing.`);
      }
      points.set(id, fixed);
    }
  }
  const stays = (record: HasZip): boolean => !removed.has(record.zip);
  return {
    points: [...points.values()].toSorted(byZip),
    states: places.states.filter(stays).toSorted(byZip),
    counties: places.counties.filter(stays).toSorted(byZip),
  };
}
