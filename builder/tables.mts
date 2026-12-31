// Reads the text tables of the Census Bureau: one line for each record, columns divided by
// "|", and the names of the columns on the first line.

import { z } from 'zod';
import { parseWith } from '../src/parse.ts';
import type { CountyRecord, PointRecord, StateRecord } from '../src/records.ts';

const MAX_NAME = 100;

const zip = z.string().regex(/^\d{5}$/u);
const name = z.string().min(1).max(MAX_NAME);
// A column that is empty is refused first: it would turn into 0.
const number = z.string().min(1).transform(Number);
const area = number.pipe(z.int().min(0));

const pointSchema = z.object({
  GEOID: zip,
  ALAND: area,
  AWATER: area,
  INTPTLAT: number.pipe(z.number().min(-90).max(90)),
  INTPTLONG: number.pipe(z.number().min(-180).max(180)),
});

const stateSchema = z.object({
  STATE: z.string().regex(/^[A-Z]{2}$/u),
  STATEFP: z.string().regex(/^\d{2}$/u),
  STATE_NAME: name,
});

// Land that is in no ZIP has a line with an empty ZIP.
const countySchema = z.object({
  GEOID_ZCTA5_20: z.union([zip, z.literal('')]),
  GEOID_COUNTY_20: z.string().regex(/^\d{5}$/u),
  NAMELSAD_COUNTY_20: name,
  AREALAND_PART: area,
  AREAWATER_PART: area,
});

const STATE_DIGITS = 2;

const byText = (one: string, other: string): number =>
  one < other ? -1 : Number(one > other);

/** The rows of a table, each checked. */
export function readTable<Schema extends z.ZodType>(
  text: string,
  schema: Schema,
): readonly z.output<Schema>[] {
  const [first = '', ...lines] = text
    .replace(/^\uFEFF/u, '')
    .trimEnd()
    .split(/\r?\n/u);
  const columns = first.split('|').map(column => column.trim());
  return lines.map((line, index) => {
    const values = line.split('|');
    return parseWith(
      schema,
      Object.fromEntries(
        columns.map((column, at) => [column, values[at]?.trim()]),
      ),
      `The table does not fit, line ${String(index + 2)}`,
    );
  });
}

/** The point inside each ZIP, and its areas, from the Gazetteer. */
export function readPoints(text: string): readonly PointRecord[] {
  return readTable(text, pointSchema).map(row => ({
    zip: row.GEOID,
    lon: row.INTPTLONG,
    lat: row.INTPTLAT,
    landM2: row.ALAND,
    waterM2: row.AWATER,
    tags: [],
  }));
}

type State = z.output<typeof stateSchema>;

function stateOf(county: string, states: ReadonlyMap<string, State>): State {
  const fips = county.slice(0, STATE_DIGITS);
  const state = states.get(fips);
  if (state === undefined) {
    throw new Error(`The list of states has no state ${fips}.`);
  }
  return state;
}

// One record for each state of a ZIP: the sum of its counties there.
function sumByState(
  counties: readonly CountyRecord[],
  states: ReadonlyMap<string, State>,
): readonly StateRecord[] {
  const sums = new Map<string, StateRecord>();
  for (const county of counties) {
    const { STATE, STATEFP, STATE_NAME } = stateOf(county.county, states);
    const key = `${county.zip} ${STATEFP}`;
    const sum = sums.get(key);
    sums.set(key, {
      zip: county.zip,
      state: STATE,
      fips: STATEFP,
      name: STATE_NAME,
      landM2: (sum?.landM2 ?? 0) + county.landM2,
      waterM2: (sum?.waterM2 ?? 0) + county.waterM2,
    });
  }
  return [...sums.values()];
}

/** The names that the records of a state and a county need. */
export interface Names {
  readonly states: ReadonlyMap<
    string,
    Readonly<Pick<StateRecord, 'fips' | 'name'>>
  >;
  readonly counties: ReadonlyMap<string, string>;
}

const byZipAndCounty = (one: CountyRecord, other: CountyRecord): number =>
  byText(one.zip + one.county, other.zip + other.county);

const namesOf = (
  states: ReadonlyMap<string, State>,
  counties: readonly z.output<typeof countySchema>[],
): Names => ({
  states: new Map(
    [...states.values()].map(state => [
      state.STATE,
      { fips: state.STATEFP, name: state.STATE_NAME },
    ]),
  ),
  counties: new Map(
    counties.map(row => [row.GEOID_COUNTY_20, row.NAMELSAD_COUNTY_20]),
  ),
});

/** The counties and the states of each ZIP, sorted, with the area it has in each. */
export function readPlaces(
  countyText: string,
  stateText: string,
): {
  readonly counties: readonly CountyRecord[];
  readonly states: readonly StateRecord[];
  readonly names: Names;
} {
  const states = new Map(
    readTable(stateText, stateSchema).map(state => [state.STATEFP, state]),
  );
  const rows = readTable(countyText, countySchema);
  const counties = rows
    .filter(row => row.GEOID_ZCTA5_20 !== '')
    .map(row => ({
      zip: row.GEOID_ZCTA5_20,
      county: row.GEOID_COUNTY_20,
      name: row.NAMELSAD_COUNTY_20,
      state: stateOf(row.GEOID_COUNTY_20, states).STATE,
      landM2: row.AREALAND_PART,
      waterM2: row.AREAWATER_PART,
    }))
    .toSorted(byZipAndCounty);
  return {
    counties,
    states: sumByState(counties, states),
    names: namesOf(states, rows),
  };
}
