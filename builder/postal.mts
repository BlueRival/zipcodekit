// The ZIPs that the Census Bureau draws no area for, and what is known of the type of each ZIP.
//
// A list has the type of nearly every ZIP. Where a ZIP is not on it, its addresses may show PO
// boxes, and it is standard by default. See .agents/data-year.md.

import { z } from 'zod';
import type { PointRecord } from '../src/records.ts';
import type { Places } from './overrides.mts';
import { type Names, readTable } from './tables.mts';
import { readTypes } from './types.mts';

const zip = z.string().regex(/^\d{5}$/u);
const number = z.string().min(1).transform(Number);
const count = number.pipe(z.int().min(0));

// COUNTY is empty where the source has none that the Census Bureau knows.
const placeSchema = z.object({
  ZIP: zip,
  LAT: number.pipe(z.number().min(-90).max(90)),
  LON: number.pipe(z.number().min(-180).max(180)),
  STATE: z.union([z.string().regex(/^[A-Z]{2}$/u), z.literal('')]),
  COUNTY: z.union([z.string().regex(/^\d{5}$/u), z.literal('')]),
});

const addressSchema = z.object({
  ZIP: zip,
  ADDRESSES: count,
  PO_BOXES: count,
  STREETS: count,
});

export type PlaceRow = z.output<typeof placeSchema>;
export type AddressRow = z.output<typeof addressSchema>;

export const readPlaceRows = (text: string): readonly PlaceRow[] =>
  readTable(text, placeSchema);

export const readAddressRows = (text: string): readonly AddressRow[] =>
  readTable(text, addressSchema);

const NO_AREA = { landM2: 0, waterM2: 0 };

// The countries whose mail the Postal Service carries at domestic rates. The Census Bureau's list
// has only states and territories.
const ASSOCIATED_STATES = [
  ['FM', { fips: '64', name: 'Federated States of Micronesia' }],
  ['MH', { fips: '68', name: 'Marshall Islands' }],
  ['PW', { fips: '70', name: 'Palau' }],
] as const;

const pointsOf = (rows: readonly PlaceRow[]): Places['points'] =>
  rows.map(row => ({
    zip: row.ZIP,
    lon: row.LON,
    lat: row.LAT,
    ...NO_AREA,
    tags: [],
  }));

function statesOf(rows: readonly PlaceRow[], names: Names): Places['states'] {
  const byLetters = new Map([...names.states, ...ASSOCIATED_STATES]);
  return rows.flatMap(({ ZIP, STATE }) => {
    const state = byLetters.get(STATE);
    return state === undefined
      ? []
      : [{ zip: ZIP, state: STATE, ...state, ...NO_AREA }];
  });
}

const countiesOf = (
  rows: readonly PlaceRow[],
  names: Names,
): Places['counties'] =>
  rows.flatMap(({ ZIP, STATE, COUNTY }) => {
    const name = names.counties.get(COUNTY);
    return name === undefined
      ? []
      : [{ zip: ZIP, county: COUNTY, name, state: STATE, ...NO_AREA }];
  });

/** The records of the ZIPs without an area. */
export function placesWithoutArea(
  rows: readonly PlaceRow[],
  withArea: ReadonlySet<string>,
  names: Names,
): Places {
  const others = rows.filter(row => !withArea.has(row.ZIP));
  return {
    points: pointsOf(others),
    states: statesOf(others, names),
    counties: countiesOf(others, names),
  };
}

const FEWEST_ADDRESSES = 3;
const SHARE_OF_PO_BOXES = 0.8;

/** The type of a ZIP that is not on the list: PO boxes where its addresses show that, and standard by default. */
export function tagsOf(
  hasArea: boolean,
  row: AddressRow | undefined,
): PointRecord['tags'] {
  const isPoBox =
    !hasArea &&
    row !== undefined &&
    row.ADDRESSES >= FEWEST_ADDRESSES &&
    row.PO_BOXES >= row.ADDRESSES * SHARE_OF_PO_BOXES;
  return isPoBox ? ['po-box'] : ['standard'];
}

/** All records: those with an area, those without, and the type of each ZIP. */
export function mergePlaces(
  areas: Places & { readonly names: Names },
  tables: {
    readonly places: string;
    readonly addresses: string;
    /** Absent while no list is in builder/sources.json. */
    readonly types: string | undefined;
  },
): Places {
  const withArea = new Set(areas.points.map(point => point.zip));
  const others = placesWithoutArea(
    readPlaceRows(tables.places),
    withArea,
    areas.names,
  );
  const addresses = new Map(
    readAddressRows(tables.addresses).map(row => [row.ZIP, row]),
  );
  const types = readTypes(tables.types ?? 'ZIP|TAGS');
  return {
    points: [...areas.points, ...others.points].map(point => ({
      ...point,
      tags:
        types.get(point.zip) ??
        tagsOf(withArea.has(point.zip), addresses.get(point.zip)),
    })),
    states: [...areas.states, ...others.states],
    counties: [...areas.counties, ...others.counties],
  };
}
