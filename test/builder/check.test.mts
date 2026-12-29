// The check that stops a data release that is not complete.

import assert from 'node:assert/strict';
import { describe, it } from 'vitest';
import { problems } from '../../builder/check.mts';

const zips = (
  ...list: readonly string[]
): readonly { readonly zip: string }[] => list.map(zip => ({ zip }));

const COMPLETE = {
  points: zips('00601', '30165'),
  states: zips('00601', '30165', '30165'),
  counties: zips('00601', '00601', '30165', '30165'),
  boundaries: zips('30165', '00601'),
};
const EXPECTED = {
  zips: 2,
  withArea: 2,
  withoutState: 0,
  withoutCounty: 0,
  inSeveralStates: 1,
  inSeveralCounties: 2,
};

describe('problems', () => {
  it('finds none in complete records', () => {
    assert.deepEqual(problems(COMPLETE, EXPECTED), []);
  });

  it('names each number that is not the expected one', () => {
    assert.deepEqual(
      problems(COMPLETE, { ...EXPECTED, zips: 3, inSeveralStates: 0 }),
      ['ZIPs: 2, not 3.', 'ZIPs in several states: 1, not 0.'],
    );
  });

  it('finds a ZIP that one file has and the points do not', () => {
    assert.deepEqual(
      problems({ ...COMPLETE, boundaries: zips('30165', '99999') }, EXPECTED),
      ['A ZIP of boundaries is not in points.'],
    );
  });

  it('counts the ZIPs that have no area, state or county', () => {
    const records = {
      ...COMPLETE,
      points: zips('00601', '30165', '20500', '96940'),
      states: zips('00601', '30165', '30165', '20500'),
    };
    assert.deepEqual(
      problems(records, {
        ...EXPECTED,
        zips: 4,
        withoutState: 1,
        withoutCounty: 2,
      }),
      [],
    );
    assert.deepEqual(problems(records, { ...EXPECTED, withArea: 3 }), [
      'ZIPs: 4, not 2.',
      'ZIPs with an area: 2, not 3.',
      'ZIPs without a state: 1, not 0.',
      'ZIPs without a county: 2, not 0.',
    ]);
  });

  it('finds a boundary that is there twice', () => {
    assert.deepEqual(
      problems(
        { ...COMPLETE, boundaries: zips('00601', '30165', '30165') },
        EXPECTED,
      ),
      ['ZIPs with several boundaries: 1, not 0.'],
    );
  });
});
