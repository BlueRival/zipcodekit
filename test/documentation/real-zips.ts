// The client of the database packages on the real data, with a list in place of a database. So
// the examples of the documentation run here with the code that an app has.

import {
  type Connect,
  connectTo,
  type Place,
  type Position,
  type Source,
} from '@zipcodekit/client/src/shared/index.ts';
import type { BoundaryRecord } from '../../src/records.ts';
import type { RealData } from './real-data.ts';

// Whether a line from the place to the east crosses this piece of an outline.
const crosses = (
  { lon, lat }: Place,
  [lon1, lat1]: Position,
  [lon2, lat2]: Position,
): boolean =>
  lat1 > lat !== lat2 > lat &&
  lon < ((lon2 - lon1) * (lat - lat1)) / (lat2 - lat1) + lon1;

// Inside is where the line crosses the outlines, holes included, an odd number of times.
const holds = ({ geometry }: BoundaryRecord, place: Place): boolean =>
  geometry.coordinates.flat().flatMap(ring =>
    ring.slice(1).filter((end, index) => {
      const start = ring[index];
      return start !== undefined && crosses(place, start, end);
    }),
  ).length %
    2 ===
  1;

const sourceOf = (data: RealData): Source => ({
  needs: { points: 1, states: 1, counties: 1, boundaries: 1 },
  loaded: async () => {
    const part = { year: data.manifest.year, layout: 1 };
    return await Promise.resolve({
      points: part,
      states: part,
      counties: part,
      boundaries: part,
    });
  },
  points: async zips =>
    await Promise.resolve(data.points.filter(({ zip }) => zips.includes(zip))),
  pointsNear: async () => await Promise.resolve(data.points),
  states: async zip =>
    await Promise.resolve(data.states.filter(one => one.zip === zip)),
  inState: async state =>
    await Promise.resolve(
      data.states.filter(one => one.state === state).map(({ zip }) => zip),
    ),
  counties: async zip =>
    await Promise.resolve(data.counties.filter(one => one.zip === zip)),
  inCounty: async county =>
    await Promise.resolve(
      data.counties.filter(one => one.county === county).map(({ zip }) => zip),
    ),
  containing: async place =>
    await Promise.resolve(
      data.boundaries.filter(one => holds(one, place)).map(({ zip }) => zip),
    ),
  boundary: async zip =>
    await Promise.resolve(
      data.boundaries.find(one => one.zip === zip)?.geometry,
    ),
  close: async () => {
    await Promise.resolve();
  },
});

/** The connect() of a database that holds the real data. */
export const connectToReal = (data: RealData): Connect =>
  connectTo({ name: 'mock', openSource: () => sourceOf(data) });
