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
const EXPECTED = { zips: 2, inSeveralStates: 1, inSeveralCounties: 2 };

describe('problems', () => {
  it('finds none in complete records', () => {
    assert.deepEqual(problems(COMPLETE, EXPECTED), []);
  });

  it('names each number that is not the expected one', () => {
    assert.deepEqual(
      problems(COMPLETE, { zips: 3, inSeveralStates: 0, inSeveralCounties: 2 }),
      ['ZIPs: 2, not 3.', 'ZIPs in several states: 1, not 0.'],
    );
  });

  it('finds a ZIP that one file has and the points do not', () => {
    assert.deepEqual(
      problems({ ...COMPLETE, boundaries: zips('30165', '99999') }, EXPECTED),
      ['The ZIPs of boundaries are not the ZIPs of points.'],
    );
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
