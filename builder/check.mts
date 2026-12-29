// Checks the records against what the sources are known to hold, before anything is released.

import type { Sources } from './manifest.mts';

interface HasZip {
  readonly zip: string;
}

/** The ZIPs of each file. */
export interface Records {
  readonly points: readonly HasZip[];
  readonly states: readonly HasZip[];
  readonly counties: readonly HasZip[];
  readonly boundaries: readonly HasZip[];
}

function countByZip(records: readonly HasZip[]): ReadonlyMap<string, number> {
  const counts = new Map<string, number>();
  for (const { zip } of records) {
    counts.set(zip, (counts.get(zip) ?? 0) + 1);
  }
  return counts;
}

const several = (counts: ReadonlyMap<string, number>): number =>
  [...counts.values()].filter(count => count > 1).length;

type Counts = Readonly<Record<keyof Records, ReadonlyMap<string, number>>>;

function wrongNumbers(
  { points, states, counties, boundaries }: Counts,
  expected: Sources['expected'],
): readonly string[] {
  const numbers = [
    ['ZIPs', points.size, expected.zips],
    ['ZIPs with an area', boundaries.size, expected.withArea],
    ['ZIPs without a state', points.size - states.size, expected.withoutState],
    [
      'ZIPs without a county',
      points.size - counties.size,
      expected.withoutCounty,
    ],
    ['ZIPs in several states', several(states), expected.inSeveralStates],
    ['ZIPs in several counties', several(counties), expected.inSeveralCounties],
    ['ZIPs with several points', several(points), 0],
    ['ZIPs with several boundaries', several(boundaries), 0],
  ] as const;
  return numbers
    .filter(([, found, wanted]) => found !== wanted)
    .map(
      ([what, found, wanted]) =>
        `${what}: ${String(found)}, not ${String(wanted)}.`,
    );
}

function wrongZips(counts: Counts): readonly string[] {
  const { points } = counts;
  return (['states', 'counties', 'boundaries'] as const)
    .filter(file => [...counts[file].keys()].some(zip => !points.has(zip)))
    .map(file => `A ZIP of ${file} is not in points.`);
}

/** Each thing that is wrong, one line each. None when the records are complete. */
export function problems(
  records: Records,
  expected: Sources['expected'],
): readonly string[] {
  const counts = {
    points: countByZip(records.points),
    states: countByZip(records.states),
    counties: countByZip(records.counties),
    boundaries: countByZip(records.boundaries),
  };
  return [...wrongNumbers(counts, expected), ...wrongZips(counts)];
}
