// The ZIPs without an area, and the type that the addresses of a ZIP show.

import assert from 'node:assert/strict';
import { describe, it } from 'vitest';
import {
  mergePlaces,
  placesWithoutArea,
  readAddressRows,
  readPlaceRows,
  tagsOf,
} from '../../builder/postal.mts';

const NAMES = {
  states: new Map([['DC', { fips: '11', name: 'District of Columbia' }]]),
  counties: new Map([['11001', 'District of Columbia']]),
};
const NO_AREA = { landM2: 0, waterM2: 0 };

const places = (...lines: readonly string[]) =>
  placesWithoutArea(
    readPlaceRows(['ZIP|LAT|LON|STATE|COUNTY', ...lines].join('\n')),
    new Set(['20001']),
    NAMES,
  );

describe('placesWithoutArea', () => {
  it('gives a ZIP without an area its point, state and county', () => {
    assert.deepEqual(places('20500|38.8946|-77.0355|DC|11001'), {
      points: [
        { zip: '20500', lon: -77.0355, lat: 38.8946, ...NO_AREA, tags: [] },
      ],
      states: [
        {
          zip: '20500',
          state: 'DC',
          fips: '11',
          name: 'District of Columbia',
          ...NO_AREA,
        },
      ],
      counties: [
        {
          zip: '20500',
          county: '11001',
          name: 'District of Columbia',
          state: 'DC',
          ...NO_AREA,
        },
      ],
    });
  });

  it('leaves a ZIP that has an area as it is', () => {
    assert.deepEqual(places('20001|38.9|-77|DC|11001').points, []);
  });

  it('gives no state and no county where none is known', () => {
    const { points, states, counties } = places('96940|7.2|134.4||');
    assert.equal(points.length, 1);
    assert.deepEqual([states, counties], [[], []]);
  });
});

const tags = (hasArea: boolean, line: string) =>
  tagsOf(
    hasArea,
    readAddressRows(`ZIP|ADDRESSES|PO_BOXES|STREETS\n80203|${line}`)[0],
  );

describe('tagsOf', () => {
  it('takes a ZIP with an area as standard, also when its addresses are PO boxes', () => {
    assert.deepEqual(tags(true, '5|0|5'), ['standard']);
    assert.deepEqual(tags(true, '5|5|0'), ['standard']);
  });

  it('knows a ZIP of PO boxes by four in five addresses, without an area', () => {
    assert.deepEqual(tags(false, '5|4|1'), ['po-box']);
    assert.deepEqual(tags(false, '5|3|2'), ['standard']);
    assert.deepEqual(tags(false, '2|2|0'), ['standard']);
  });

  it('takes a ZIP without addresses as standard', () => {
    assert.deepEqual(tagsOf(true, undefined), ['standard']);
    assert.deepEqual(tagsOf(false, undefined), ['standard']);
  });
});

describe('mergePlaces', () => {
  it('puts the ZIPs without an area next to the others, with the listed type or that of their addresses', () => {
    const areas = {
      points: [
        { zip: '20001', lon: -77, lat: 38.9, landM2: 5, waterM2: 0, tags: [] },
      ],
      states: [],
      counties: [],
      names: NAMES,
    };
    const { points, states } = mergePlaces(areas, {
      places:
        'ZIP|LAT|LON|STATE|COUNTY\n20001|1|1|DC|11001\n20013|38.9|-77|DC|11001\n20500|38.9|-77|DC|11001',
      addresses:
        'ZIP|ADDRESSES|PO_BOXES|STREETS\n20001|9|0|9\n20013|9|9|0\n20500|9|9|0\n99999|9|9|0',
      types: 'ZIP|TAGS\n20500|single-organization\n99998|standard',
    });
    assert.deepEqual(
      points.map(({ zip, landM2, tags: found }) => [zip, landM2, found]),
      [
        ['20001', 5, ['standard']],
        ['20013', 0, ['po-box']],
        ['20500', 0, ['single-organization']],
      ],
    );
    assert.deepEqual(
      states.map(({ zip }) => zip),
      ['20013', '20500'],
    );
  });
});
