// Makes the three source tables that are not from the Census Bureau: where the ZIPs without an
// area are, what the addresses of each ZIP look like, and the type of each ZIP. The files they come from change at their
// address from day to day, so the tables are published as the GitHub release sources-<year>.
//
//   node builder/snapshot.mts <downloads> <output>
//
// .agents/data-year.md says which files <downloads> must hold.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  addressTable,
  type GeoNamesFile,
  placeTable,
} from './snapshot-tables.mts';
import { typeTable } from './types.mts';

const TERRITORIES = ['PR', 'VI', 'GU', 'AS', 'MP', 'FM', 'MH', 'PW'] as const;
const TAX_FILES = ['eo1.csv', 'eo2.csv', 'eo3.csv', 'eo4.csv'] as const;
const COUNTIES = 'tab20_zcta520_county20_natl.txt';
const STATES = 'national_state2020.txt';
const TYPES = 'zip-codes-database-FREE.csv';

const [downloads, output] = process.argv.slice(2);
if (downloads === undefined || output === undefined) {
  console.error('Usage: node builder/snapshot.mts <downloads> <output>');
  process.exitCode = 1;
} else {
  const read = (name: string): string =>
    readFileSync(join(downloads, name), 'utf8');
  const files: readonly GeoNamesFile[] = [
    ...TERRITORIES.map(state => ({ state, text: read(`${state}.txt`) })),
    { state: undefined, text: read('US.txt') },
  ];
  writeFileSync(
    join(output, 'places.txt'),
    placeTable(files, { states: read(STATES), counties: read(COUNTIES) }),
  );
  writeFileSync(
    join(output, 'addresses.txt'),
    addressTable(
      TAX_FILES.map(name => readFileSync(join(downloads, name), 'latin1')),
    ),
  );
  writeFileSync(join(output, 'types.txt'), typeTable(read(TYPES)));
}
