// The text tables of the Census Bureau, and the records made from them.

import assert from 'node:assert/strict';
import { describe, it } from 'vitest';
import { readPlaces, readPoints } from '../../builder/tables.mts';

const POINTS = [
  'GEOID|GEOIDFQ|ALAND|AWATER|ALAND_SQMI|AWATER_SQMI|INTPTLAT|INTPTLONG',
  '00601|860Z200US00601|166744424|795116|64.38|0.307|18.180621|-66.749931',
  '',
].join('\n');

const STATES = [
  'STATE|STATEFP|STATENS|STATE_NAME',
  'AL|01|01779775|Alabama',
  'GA|13|01705317|Georgia',
].join('\r\n');

const COUNTIES = [
  '\uFEFFGEOID_ZCTA5_20|GEOID_COUNTY_20|NAMELSAD_COUNTY_20|AREALAND_PART|AREAWATER_PART',
  '|01003|Baldwin County|339765765|927218265',
  '30165|13115|Floyd County|700|7',
  '30165|01019|Cherokee County|20|2',
  '30165|13055|Chattooga County|300|3',
].join('\n');

describe('readPoints', () => {
  it('reads the point and the areas of each ZIP', () => {
    assert.deepEqual(readPoints(POINTS), [
      {
        zip: '00601',
        lon: -66.749931,
        lat: 18.180621,
        landM2: 166744424,
        waterM2: 795116,
        tags: [],
      },
    ]);
  });

  it('refuses a value that does not fit, and names the line and the column', () => {
    assert.throws(
      () => readPoints(POINTS.replace('18.180621', '')),
      /line 2[^]*INTPTLAT/u,
    );
  });

  it('refuses a table without a column it needs', () => {
    assert.throws(
      () => readPoints(POINTS.replace('INTPTLAT', 'LAT')),
      /INTPTLAT/u,
    );
  });
});

describe('readPlaces', () => {
  it('lists each county of a ZIP, and leaves out land in no ZIP', () => {
    assert.deepEqual(readPlaces(COUNTIES, STATES).counties, [
      {
        zip: '30165',
        county: '01019',
        name: 'Cherokee County',
        state: 'AL',
        landM2: 20,
        waterM2: 2,
      },
      {
        zip: '30165',
        county: '13055',
        name: 'Chattooga County',
        state: 'GA',
        landM2: 300,
        waterM2: 3,
      },
      {
        zip: '30165',
        county: '13115',
        name: 'Floyd County',
        state: 'GA',
        landM2: 700,
        waterM2: 7,
      },
    ]);
  });

  it('adds up the counties of a ZIP in each of its states', () => {
    assert.deepEqual(readPlaces(COUNTIES, STATES).states, [
      {
        zip: '30165',
        state: 'AL',
        fips: '01',
        name: 'Alabama',
        landM2: 20,
        waterM2: 2,
      },
      {
        zip: '30165',
        state: 'GA',
        fips: '13',
        name: 'Georgia',
        landM2: 1000,
        waterM2: 10,
      },
    ]);
  });

  it('refuses a county of a state that the list of states does not have', () => {
    assert.throws(
      () => readPlaces(COUNTIES, STATES.replace('|13|', '|14|')),
      /no state 13/u,
    );
  });
});
