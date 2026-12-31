// What is kept of the files of GeoNames and of the Internal Revenue Service. No name of an
// organization and no address is kept: only how many there are.

import { z } from 'zod';
import { readTable } from './tables.mts';

/** A file of GeoNames. The files of the territories do not say which territory they are. */
export interface GeoNamesFile {
  readonly state: string | undefined;
  readonly text: string;
}

interface Place {
  readonly zip: string;
  readonly name: string;
  readonly state: string;
  readonly county: string;
  readonly lat: string;
  readonly lon: string;
}

const DIGITS = /^\d{5}$/u;
// The places that GeoNames has for military mail are not where the mail goes.
const MILITARY = /^(?:APO|FPO|DPO)\b/u;

const byText = (one: string, other: string): number =>
  one < other ? -1 : Number(one > other);

const linesOf = (text: string): readonly string[] =>
  text.split(/\r?\n/u).filter(line => line !== '');

const stateSchema = z.object({ STATE: z.string(), STATEFP: z.string() });

// The first digits of a county are its state. Puerto Rico has its counties where the other
// territories have their number.
function countyOf(
  state: string | undefined,
  [first, second]: readonly [string, string],
  digits: ReadonlyMap<string, string>,
): string {
  if (state === 'PR') {
    return `${digits.get(state) ?? ''}${first}`;
  }
  return `${state === undefined ? (digits.get(first) ?? '') : first}${second}`;
}

function readGeoNames(
  { state, text }: GeoNamesFile,
  digits: ReadonlyMap<string, string>,
): readonly Place[] {
  return linesOf(text).map(line => {
    const values = line.split('\t');
    const at = (index: number): string => values[index] ?? '';
    const [zip, lat, lon] = [at(1), at(9), at(10)];
    if (!DIGITS.test(zip) || lat === '' || lon === '') {
      throw new Error(`GeoNames does not fit: ${line}`);
    }
    return {
      zip,
      name: at(2),
      state: state ?? at(4),
      county: countyOf(state, [at(4), at(6)], digits),
      lat,
      lon,
    };
  });
}

const countySchema = z.object({
  GEOID_ZCTA5_20: z.string(),
  GEOID_COUNTY_20: z.string().regex(DIGITS),
});

interface Counties {
  readonly known: ReadonlySet<string>;
  /** The county of each ZIP that is in one county. */
  readonly ofZip: ReadonlyMap<string, string>;
}

function readCounties(text: string): Counties {
  const rows = readTable(text, countySchema);
  const ofZip = new Map<string, string>();
  const several = new Set<string>();
  for (const { GEOID_ZCTA5_20: zip, GEOID_COUNTY_20: county } of rows) {
    if (ofZip.has(zip)) {
      several.add(zip);
    }
    ofZip.set(zip, county);
  }
  return {
    known: new Set(rows.map(row => row.GEOID_COUNTY_20)),
    ofZip: new Map([...ofZip].filter(([zip]) => !several.has(zip))),
  };
}

const placeKey = ({ state, name }: Place): string => `${state} ${name}`;

// GeoNames has the areas that replaced the counties of Connecticut. There, a ZIP gets the
// county of the other ZIPs of its town, when they are all in one.
function countiesByTown(
  places: readonly Place[],
  { ofZip }: Counties,
): ReadonlyMap<string, string> {
  const towns = new Map<string, string>();
  for (const place of places) {
    const county = ofZip.get(place.zip);
    const key = placeKey(place);
    if (county !== undefined) {
      const isOther = (towns.get(key) ?? county) !== county;
      towns.set(key, isOther ? '' : county);
    }
  }
  return towns;
}

/** Where each ZIP is. A ZIP whose county is not known has none. */
export function placeTable(
  files: readonly GeoNamesFile[],
  tables: { readonly states: string; readonly counties: string },
): string {
  const digits = new Map(
    readTable(tables.states, stateSchema).map(row => [row.STATE, row.STATEFP]),
  );
  const counties = readCounties(tables.counties);
  const places = files
    .flatMap(file => readGeoNames(file, digits))
    .filter(place => !MILITARY.test(place.name));
  const towns = countiesByTown(places, counties);
  // The first place of a ZIP is kept.
  const byZip = new Map(
    places.toReversed().map(place => [place.zip, place] as const),
  );
  const lines = [...byZip.values()]
    .toSorted((one, other) => byText(one.zip, other.zip))
    .map(place => {
      const county = counties.known.has(place.county)
        ? place.county
        : (towns.get(placeKey(place)) ?? '');
      return [place.zip, place.lat, place.lon, place.state, county].join('|');
    });
  return `${['ZIP|LAT|LON|STATE|COUNTY', ...lines].join('\n')}\n`;
}

const PO_BOX = /^(?:(?:P ?O ?|POST OFFICE )?BOX\b|P ?O ?BOX|PO BX|PO DRAWER)/u;
const NOT_KEPT = /[^A-Z\d ]/gu;
const WORDS_OF_A_STREET = 2;
const ZIP_DIGITS = 5;
// A value of CSV: in quotes, or up to the next comma.
const VALUE = /(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/gu;

const valuesOf = (line: string): readonly string[] =>
  [...line.matchAll(VALUE)].map(([, quoted, plain]) => quoted ?? plain ?? '');

interface Address {
  readonly zip: string;
  readonly isPoBox: boolean;
  /** The first words of the street. Empty for a PO box. */
  readonly street: string;
}

function readAddress(zip: string, address: string): Address {
  const text = address.toUpperCase().replaceAll(NOT_KEPT, '');
  const isPoBox = PO_BOX.test(text);
  const words = text.trim().split(/ +/u).slice(0, WORDS_OF_A_STREET);
  return {
    zip: zip.slice(0, ZIP_DIGITS),
    isPoBox,
    street: isPoBox ? '' : words.join(' '),
  };
}

function readAddresses(file: string): readonly Address[] {
  const [first = '', ...lines] = linesOf(file);
  const columns = valuesOf(first);
  const zipAt = columns.indexOf('ZIP');
  const streetAt = columns.indexOf('STREET');
  return lines.map(line => {
    const values = valuesOf(line);
    if (values.length !== columns.length) {
      throw new Error(`The list of organizations does not fit: ${line}`);
    }
    return readAddress(values[zipAt] ?? '', values[streetAt] ?? '');
  });
}

const addressLine = (zip: string, addresses: readonly Address[]): string => {
  const streets = new Set(addresses.map(address => address.street));
  streets.delete('');
  const poBoxes = addresses.filter(address => address.isPoBox).length;
  return [zip, addresses.length, poBoxes, streets.size].join('|');
};

/** How many addresses each ZIP has in the list of tax-exempt organizations, and which kinds. */
export function addressTable(files: readonly string[]): string {
  const addresses = files
    .flatMap(readAddresses)
    .filter(({ zip }) => DIGITS.test(zip));
  const lines = [...Map.groupBy(addresses, ({ zip }) => zip)]
    .toSorted(([one], [other]) => byText(one, other))
    .map(([zip, found]) => addressLine(zip, found));
  return `${['ZIP|ADDRESSES|PO_BOXES|STREETS', ...lines].join('\n')}\n`;
}
