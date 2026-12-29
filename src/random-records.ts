// Random records for the tests of a real database, most of them ordinary, and many at the edge of what the
// core allows. The same seed gives the same records again.

import type { PointRecord, StateRecord, Tag } from './records.ts';

export type Random = (below: number) => number;

const RECORDS = 50;
export const SEEDS = 2 ** 31;
const EDGE_EVERY = 5;

// The generator of Park and Miller.
export function randomFrom(seed: number): Random {
  let state = (seed % (SEEDS - 2)) + 1;
  return below => {
    state = (state * 48_271) % (SEEDS - 1);
    return state % below;
  };
}

const pick = <Value>(
  random: Random,
  edges: readonly [Value, ...(readonly Value[])],
  other: () => Value,
): Value =>
  random(EDGE_EVERY) === 0
    ? (edges[random(edges.length)] ?? edges[0])
    : other();

// Seven decimals are a centimeter.
const DECIMALS = 1e7;
const degrees = (random: Random, most: number): number =>
  pick(
    random,
    [most, -most, 0, 1 / DECIMALS],
    () => (random(2 * most * DECIMALS + 1) - most * DECIMALS) / DECIMALS,
  );

const LARGEST_AREA = 1e13;
const area = (random: Random): number =>
  pick(
    random,
    [0, 1, LARGEST_AREA],
    () => random(SEEDS - 1) * random(Math.floor(LARGEST_AREA / SEEDS)),
  );

const randomAreas = (random: Random) => ({
  landM2: area(random),
  waterM2: area(random),
});

const digits = (value: number, length: number): string =>
  String(value).padStart(length, '0');

const LETTERS = 26;
const letter = (random: Random): string =>
  String.fromCodePoint(65 + random(LETTERS));

const CODE_POINTS = 0x11_00_00;
const LONGEST_NAME = 50;
// The core refuses a control character in a name. Half of a surrogate pair is no character.
const NO_CHARACTER = /[\p{Cc}\p{Cs}]/gu;
const TRICKY = [
  "'",
  '"',
  '\\',
  '`',
  ' ',
  '%',
  '$1',
  '{}',
  '\u{FFFF}',
  '\u{1F54A}',
  '\u{10FFFF}',
  'e\u{301}',
] as const;

const nameOf = (random: Random): string => {
  const characters = Array.from({ length: 1 + random(LONGEST_NAME) }, () =>
    pick(random, TRICKY, () => String.fromCodePoint(random(CODE_POINTS))),
  );
  const name = characters.join('').replaceAll(NO_CHARACTER, '');
  return name === '' ? 'A' : name.slice(0, LONGEST_NAME).toWellFormed();
};

const ZIPS = 100_000;
// Different ZIPs, from a random one on.
const randomZips = (random: Random): readonly string[] => {
  const first = random(ZIPS);
  const step = 1 + random(ZIPS / RECORDS);
  return Array.from({ length: RECORDS }, (_, index) =>
    digits((first + index * step) % ZIPS, 5),
  );
};

const TAGS: readonly [readonly Tag[], ...(readonly (readonly Tag[])[])] = [
  [],
  ['standard'],
  ['po-box'],
  ['single-organization'],
  ['military'],
  ['military', 'apo'],
  ['military', 'dpo'],
];

export const randomPoints = (random: Random): readonly PointRecord[] =>
  randomZips(random).map(zip => ({
    zip,
    lon: degrees(random, 180),
    lat: degrees(random, 90),
    ...randomAreas(random),
    tags: TAGS[random(TAGS.length)] ?? [],
  }));

export const randomStates = (random: Random): readonly StateRecord[] =>
  randomZips(random).map(zip => ({
    zip,
    state: `${letter(random)}${letter(random)}`,
    fips: digits(random(100), 2),
    name: nameOf(random),
    ...randomAreas(random),
  }));
