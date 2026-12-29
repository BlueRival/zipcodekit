// The manual fixes, and what is refused in them.

import assert from 'node:assert/strict';
import { describe, it } from 'vitest';
import { overridesSchema, withOverrides } from '../../builder/overrides.mts';
import type { PointRecord } from '../../src/records.ts';

const WHY = { source: 'https://example.com/zip', reason: 'The data is wrong.' };
const NO_AREA = { landM2: 0, waterM2: 0 };

const point = (zip: string): PointRecord => ({
  zip,
  lon: -77,
  lat: 38,
  landM2: 5,
  waterM2: 6,
  tags: ['standard'],
});
const state = (zip: string) => ({
  zip,
  state: 'DC',
  fips: '11',
  name: 'District of Columbia',
  ...NO_AREA,
});
const county = (zip: string) => ({
  zip,
  county: '11001',
  name: 'District of Columbia',
  state: 'DC',
  ...NO_AREA,
});
const PLACES = {
  points: [point('20001'), point('20002')],
  states: [state('20001'), state('20002')],
  counties: [county('20001'), county('20002')],
};

const fix = (values: Readonly<Record<string, object>>) =>
  withOverrides(PLACES, overridesSchema.parse(values));

describe('withOverrides', () => {
  it('changes the tags, and leaves the other values', () => {
    const { points, states } = fix({
      20001: { ...WHY, tags: ['single-organization'] },
    });
    assert.deepEqual(points, [
      { ...point('20001'), tags: ['single-organization'] },
      point('20002'),
    ]);
    assert.deepEqual(states, PLACES.states);
  });

  it('moves the point, and leaves the tags', () => {
    assert.deepEqual(fix({ 20002: { ...WHY, lon: 1, lat: 2 } }).points[1], {
      ...point('20002'),
      lon: 1,
      lat: 2,
    });
  });

  it('adds a ZIP that the data does not have', () => {
    assert.deepEqual(
      fix({ '09002': { ...WHY, lon: 1, lat: 2, tags: ['military', 'apo'] } })
        .points[0],
      { zip: '09002', lon: 1, lat: 2, ...NO_AREA, tags: ['military', 'apo'] },
    );
  });

  it('removes every record of a ZIP', () => {
    assert.deepEqual(fix({ 20001: { ...WHY, remove: true } }), {
      points: [point('20002')],
      states: [state('20002')],
      counties: [county('20002')],
    });
  });

  it('refuses a fix that does nothing, or cannot be done', () => {
    assert.throws(
      () => fix({ 20001: { ...WHY, tags: ['standard'] } }),
      /20001 changes nothing/u,
    );
    assert.throws(
      () => fix({ 99999: { ...WHY, tags: ['po-box'] } }),
      /99999 is not in the data. A new ZIP needs lon and lat/u,
    );
    assert.throws(
      () => fix({ 99999: { ...WHY, remove: true } }),
      /99999 is not in the data/u,
    );
  });

  it('refuses a fix that is not complete', () => {
    for (const wrong of [
      { tags: ['po-box'] },
      { ...WHY },
      { ...WHY, lon: 1 },
      { ...WHY, remove: true, tags: ['po-box'] },
      { ...WHY, tags: ['apo'] },
      { ...WHY, tags: ['standard', 'po-box'] },
    ]) {
      assert.equal(overridesSchema.safeParse({ 20001: wrong }).success, false);
    }
  });
});
