// The reader of the Postal Service's list, on small workbooks of the test.

import assert from 'node:assert/strict';
import { describe, it } from 'vitest';
import { readPostalList } from '../../src/postal-service.ts';
import { readWorkbook } from '../../src/workbook.ts';
import { archiveOf, LIST_COLUMNS, workbookOf } from '../mock/workbook.ts';

const listOf = (
  ...rows: readonly (readonly string[])[]
): ReturnType<typeof readPostalList> =>
  readPostalList(workbookOf([LIST_COLUMNS, ...rows]));

describe('the list of the Postal Service', () => {
  it.each([
    ['', 'DENVER', ['standard']],
    ['P', 'DENVER', ['po-box']],
    ['U', 'DENVER', ['single-organization']],
    ['M', 'APO', ['military', 'apo']],
    ['M', 'FPO', ['military', 'fpo']],
    ['M', 'DPO', ['military', 'dpo']],
    ['M', 'CAMP', ['military']],
  ])('reads the class "%s" of %s', (type, place, tags) => {
    const list = listOf(['80201', type, place, 'CO', '80202']);
    assert.deepEqual(list.get('80201'), {
      tags,
      officeZip: '80202',
      officeState: 'CO',
    });
  });

  it('reads names of columns over several rows, and ZIPs as numbers', () => {
    const list = readPostalList(
      workbookOf([
        ['', 'ZIP', '', '', ''],
        ['DELIVERY', 'CLASS', 'LOCALE', 'PHYSICAL', 'PHYSICAL'],
        ['ZIPCODE', 'CODE', 'NAME', 'STATE', 'ZIP'],
        ['00501', 'U', 'HOLTSVILLE', 'NY', '11742'],
        ['544', 'U', 'HOLTSVILLE', '', ''],
      ]),
    );
    assert.deepEqual([...list.keys()], ['00501', '00544']);
    assert.equal(list.get('00544')?.officeZip, undefined);
  });

  it('takes a ZIP that is there twice once, and refuses two types for it', () => {
    const row = ['80201', 'P', 'DENVER', 'CO', '80202'];
    assert.equal(listOf(row, row).size, 1);
    assert.throws(
      () => listOf(row, ['80201', 'U', 'DENVER', 'CO', '80202']),
      /two types for 80201/u,
    );
  });

  it('refuses a list that it does not understand', () => {
    assert.throws(
      () => listOf(['80201', 'X', 'DENVER', 'CO', '80202']),
      /a row does not fit:\n {2}type/u,
    );
    assert.throws(
      () => readPostalList(workbookOf([['ZIP'], ['80201']])),
      /no column DELIVERY ZIPCODE/u,
    );
    assert.throws(() => listOf(), /no ZIP codes/u);
  });
});

describe('a workbook', () => {
  it('gives the text of shared cells, numbers and marks', () => {
    const sheet =
      '<row r="1"><c r="A1" t="s"><v>1</v></c><c r="B1"><v>7</v></c><c r="C1" s="2"/></row>';
    const [rows] = readWorkbook(
      archiveOf({
        'xl/sharedStrings.xml':
          '<sst><si><t>no</t></si><si><r><t xml:space="preserve">A &amp;lt; </t></r><r><t>B  </t></r></si></sst>',
        'xl/worksheets/sheet1.xml': sheet,
      }),
    );
    assert.deepEqual(
      rows?.map(row => [...row]),
      [
        [
          ['A', 'A &lt; B'],
          ['B', '7'],
        ],
      ],
    );
  });

  it('refuses a file that is not one, or is damaged', () => {
    assert.throws(
      () => readWorkbook(Buffer.from('<html></html>'.repeat(9))),
      /not an Excel workbook/u,
    );
    const damaged = workbookOf([['a']]);
    damaged.writeUInt32LE(0, damaged.length - 6);
    assert.throws(() => readWorkbook(damaged), /table of contents/u);
  });
});
