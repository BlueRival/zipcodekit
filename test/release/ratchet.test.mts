import assert from 'node:assert/strict';
import { describe, it } from 'vitest';
import { ratchetReport } from '../../.github/scripts/ratchet.mts';

const LIMIT = { minutes: 10, file: '.github/test-time.json' };

describe('ratchetReport', () => {
  it('warns when the tests took longer than the limit', () => {
    assert.deepEqual(ratchetReport('The tests', 11 * 60 + 30, LIMIT), {
      level: 'warning',
      text: 'The tests took 11.5 minutes, over the limit of 10 minutes in .github/test-time.json.',
    });
  });

  it('says how far the limit can come down when the tests took a whole minute less', () => {
    assert.deepEqual(ratchetReport('The tests', 7 * 60 + 40, LIMIT), {
      level: 'notice',
      text: 'The tests took 7.7 minutes. The limit in .github/test-time.json can come down from 10 to 8 minutes.',
    });
  });

  it('only reports the time when it is within a minute of the limit', () => {
    assert.deepEqual(ratchetReport('The tests', 9 * 60 + 10, LIMIT), {
      level: 'notice',
      text: 'The tests took 9.2 minutes, within the limit of 10 minutes in .github/test-time.json.',
    });
  });
});
