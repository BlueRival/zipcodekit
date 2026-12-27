import { expect, it } from 'vitest';
import { strays } from '../../.github/scripts/same-line-rules.mts';

it('names each one that is on another line, ahead or behind', () => {
  const found = strays([
    { name: 'zipcodekit', version: '0.4.1' },
    { name: 'same', version: '0.4.9' },
    { name: 'behind', version: '0.3.4' },
    { name: 'ahead', version: '1.4.0' },
  ]);
  expect(found.map(text => text.split(' ')[0])).toEqual(['behind', 'ahead']);
});
