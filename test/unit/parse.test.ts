import assert from 'node:assert/strict';
import { describe, it } from 'vitest';
import { z } from 'zod';
import { messageOf, parseWith } from '../../src/parse.ts';

describe('parseWith', () => {
  it('names the place of each problem, and none for the value itself', () => {
    const schema = z.object({ year: z.number() });
    assert.throws(
      () => parseWith(schema, { year: '1' }, 'Bad'),
      /^Error: Bad:\n {2}year: /u,
    );
    assert.throws(
      () => parseWith(schema, 1, 'Bad'),
      /^Error: Bad:\n {2}Invalid/u,
    );
  });
});

describe('messageOf', () => {
  it('gives the message of an error, and the text of anything else', () => {
    assert.equal(messageOf(new Error('no')), 'no');
    assert.equal(messageOf({ code: 1 }), '{ code: 1 }');
  });
});
