// The type of each ZIP, from the list that has it.

import assert from 'node:assert/strict';
import { describe, it } from 'vitest';
import { readTypes, typeTable } from '../../builder/types.mts';

const list = (...lines: readonly string[]): string =>
  [
    'ZipCode,City,State,Latitude,Longitude,Classification,Population',
    ...lines,
  ].join('\r\n');

const military = (city: string): string =>
  typeTable(list(`"09002","${city}","AE","0","0","M","0"`)).split('\n')[1] ??
  '';

describe('typeTable', () => {
  it('has the tags of each class, in the order of the ZIPs', () => {
    assert.equal(
      typeTable(
        list(
          '"20500","WASHINGTON","DC","38.8946","-77.0355","U","0"',
          '"02801","ADAMSVILLE","RI","41.5544","-71.1314","P","0"',
          '"02804","ASHAWAY","RI","41.4351","-71.7623","","2782"',
        ),
      ),
      'ZIP|TAGS\n02801|po-box\n02804|standard\n20500|single-organization\n',
    );
  });

  it('names the system of military mail', () => {
    assert.deepEqual(['APO', 'FPO AE', 'DPO', 'FORT KNOX'].map(military), [
      '09002|military apo',
      '09002|military fpo',
      '09002|military dpo',
      '09002|military',
    ]);
  });

  it('takes a ZIP that has two lines once, and refuses two types for it', () => {
    const line = '"02801","ADAMSVILLE","RI","41","-71","P","0"';
    assert.equal(typeTable(list(line, line)), 'ZIP|TAGS\n02801|po-box\n');
    assert.throws(
      () => typeTable(list(line, line.replace('"P"', '"U"'))),
      /two types for 02801/u,
    );
  });

  it('refuses a class it does not know', () => {
    assert.throws(
      () => typeTable(list('"02801","ADAMSVILLE","RI","41","-71","X","0"')),
      /does not fit: "02801"/u,
    );
  });
});

describe('readTypes', () => {
  it('has the tags of each ZIP', () => {
    assert.deepEqual(
      [...readTypes('ZIP|TAGS\n09002|military apo\n20500|standard')],
      [
        ['09002', ['military', 'apo']],
        ['20500', ['standard']],
      ],
    );
  });

  it('refuses tags that do not go together, and none', () => {
    assert.throws(() => readTypes('ZIP|TAGS\n20500|standard po-box'));
    assert.throws(() => readTypes('ZIP|TAGS\n20500|'));
  });
});
