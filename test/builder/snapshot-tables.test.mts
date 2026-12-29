// The two tables that are made from the files of GeoNames and of the Internal Revenue Service.

import assert from 'node:assert/strict';
import { describe, it } from 'vitest';
import { addressTable, placeTable } from '../../builder/snapshot-tables.mts';

const TABLES = {
  states:
    'STATE|STATEFP|STATENS|STATE_NAME\nCT|09|1|Connecticut\nDC|11|2|District of Columbia\nPR|72|3|Puerto Rico',
  counties: [
    'GEOID_ZCTA5_20|GEOID_COUNTY_20',
    '20001|11001',
    '06901|09001',
    '06001|09003',
    '06002|09003',
    '06002|09005',
    '00601|72001',
    '00820|78010',
  ].join('\n'),
};

const row = (
  zip: string,
  name: string,
  [one, two]: readonly [string, string],
): string =>
  ['US', zip, name, '', one, '', two, '', '', '38', '-77'].join('\t');

const table = (state: string | undefined, ...lines: readonly string[]) =>
  placeTable([{ state, text: `${lines.join('\n')}\n` }], TABLES)
    .trimEnd()
    .split('\n')
    .slice(1);

describe('placeTable', () => {
  it('gives the place, state and county of each ZIP, sorted', () => {
    assert.deepEqual(
      table(
        undefined,
        row('20500', 'Washington', ['DC', '001']),
        row('20002', 'Washington', ['DC', '001']),
      ),
      ['20002|38|-77|DC|11001', '20500|38|-77|DC|11001'],
    );
  });

  it('knows the counties of the territories', () => {
    assert.deepEqual(table('PR', row('00602', 'Aguada', ['001', ''])), [
      '00602|38|-77|PR|72001',
    ]);
    assert.deepEqual(table('VI', row('00821', 'St. Croix', ['78', '010'])), [
      '00821|38|-77|VI|78010',
    ]);
  });

  it('takes the county of the town where the county is not one', () => {
    const lines = table(
      undefined,
      row('06901', 'Stamford', ['CT', '190']),
      row('06911', 'Stamford', ['CT', '190']),
      row('06999', 'Abington', ['CT', '150']),
    );
    assert.deepEqual(lines, [
      '06901|38|-77|CT|09001',
      '06911|38|-77|CT|09001',
      '06999|38|-77|CT|',
    ]);
  });

  it('gives no county to a town whose ZIPs are in several', () => {
    const lines = table(
      undefined,
      row('06001', 'Avon', ['CT', '110']),
      row('06901', 'Avon', ['CT', '110']),
      row('06003', 'Avon', ['CT', '110']),
      row('06002', 'Bloomfield', ['CT', '110']),
      row('06004', 'Bloomfield', ['CT', '110']),
    );
    assert.deepEqual(
      lines.filter(line => line.endsWith('|')).map(line => line.slice(0, 5)),
      ['06001', '06002', '06003', '06004', '06901'],
    );
  });

  it('leaves out military mail, and the second place of a ZIP', () => {
    assert.deepEqual(
      table(
        undefined,
        row('09002', 'APO AE', ['', '']),
        row('20500', 'Washington', ['DC', '001']),
        row('20500', 'Elsewhere', ['CT', '190']),
      ),
      ['20500|38|-77|DC|11001'],
    );
  });

  it('refuses a line of any other text', () => {
    assert.throws(() => table(undefined, 'US\t2050'), /does not fit: US/u);
  });
});

const COLUMNS = 'EIN,NAME,STREET,ZIP';

describe('addressTable', () => {
  it('counts the addresses, the PO boxes and the different streets', () => {
    assert.equal(
      addressTable([
        [
          COLUMNS,
          '1,A,PO BOX 12,20500-0001',
          '2,"B, ""C""",P.O. BOX 7,20500',
          '3,D,1600 Pennsylvania Ave,20500',
          '4,E,"1600 PENNSYLVANIA AVE, NW",20500',
          '5,F,,20500',
        ].join('\r\n'),
        `${COLUMNS}\n6,G,1 BOXWOOD LN,00601\n7,H,2 MAIN ST,`,
      ]),
      'ZIP|ADDRESSES|PO_BOXES|STREETS\n00601|1|0|1\n20500|5|2|1\n',
    );
  });

  it('refuses a line that does not have every column', () => {
    assert.throws(
      () => addressTable([`${COLUMNS}\n1,A`]),
      /does not fit: 1,A/u,
    );
  });
});
