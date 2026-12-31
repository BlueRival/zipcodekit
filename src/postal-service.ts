// The Postal Service's own list of ZIP codes, the ZIP Locale Detail. The command downloads it
// from the Postal Service, on the computer that runs the load. No copy of it is in this package or
// in a data release.

import { z } from 'zod';
import { request } from './download.ts';
import { messageOf, parseWith } from './parse.ts';
import type { PointRecord } from './records.ts';
import { readWorkbook, type Row } from './workbook.ts';

/** The page that has the link to the newest list. */
export const POSTAL_SERVICE_PAGE =
  'https://postalpro.usps.com/ZIP_Locale_Detail';

/** What the list says about a ZIP. */
export interface ListedZip {
  readonly tags: PointRecord['tags'];
  /** The ZIP and the state of the post office that handles its mail, where the list has them. */
  readonly officeZip: string | undefined;
  readonly officeState: string | undefined;
}

export type PostalList = ReadonlyMap<string, ListedZip>;

const ZIP_DIGITS = 5;

// A workbook may hold a ZIP as a number, which has no zeros in front.
const zip = z
  .string()
  .regex(/^\d{1,5}$/u)
  .transform(digits => digits.padStart(ZIP_DIGITS, '0'));

const COLUMNS = {
  zip: 'DELIVERY ZIPCODE',
  type: 'ZIP CLASS CODE',
  place: 'LOCALE NAME',
  officeZip: 'PHYSICAL ZIP',
  officeState: 'PHYSICAL STATE',
} as const;

const rowSchema = z.object({
  zip,
  // Absent for a ZIP that is none of the others.
  type: z.enum(['P', 'U', 'M']).optional(),
  place: z.string(),
  officeZip: zip.optional(),
  officeState: z
    .string()
    .regex(/^[A-Z]{2}$/u)
    .optional(),
});

type ListRow = z.output<typeof rowSchema>;

const MILITARY = {
  APO: ['military', 'apo'],
  FPO: ['military', 'fpo'],
  DPO: ['military', 'dpo'],
} as const;

function tagsOf({ type, place }: ListRow): PointRecord['tags'] {
  switch (type) {
    case 'P':
      return ['po-box'];
    case 'U':
      return ['single-organization'];
    case 'M': {
      const system = z.enum(['APO', 'FPO', 'DPO']).safeParse(place);
      return system.success ? MILITARY[system.data] : ['military'];
    }
    case undefined:
      return ['standard'];
    default:
      return type satisfies never;
  }
}

const isData = (row: Row): boolean =>
  row.values().some(text => /^\d{5}$/u.test(text));

// The name of a column may go over several rows, as in "DELIVERY" above "ZIPCODE".
function lettersOf(heads: readonly Row[], name: string): string {
  const letters = new Set(heads.flatMap(row => [...row.keys()]));
  const found = [...letters].find(
    letter => heads.flatMap(row => row.get(letter) ?? []).join(' ') === name,
  );
  if (found === undefined) {
    throw new Error(`it has no column ${name}`);
  }
  return found;
}

function rowsOf(sheet: readonly Row[]): readonly ListRow[] {
  const start = sheet.findIndex(isData);
  if (start === -1) {
    return [];
  }
  const heads = sheet.slice(0, start);
  const columns = Object.entries(COLUMNS).map(
    ([key, name]) => [key, lettersOf(heads, name)] as const,
  );
  return sheet
    .slice(start)
    .filter(row => row.size > 0)
    .map(row =>
      parseWith(
        rowSchema,
        Object.fromEntries(
          columns.map(([key, letters]) => [key, row.get(letters)]),
        ),
        'a row does not fit',
      ),
    );
}

/** What a workbook of the Postal Service says about each ZIP. */
export function readPostalList(file: Readonly<Buffer>): PostalList {
  const list = new Map<string, ListedZip>();
  for (const row of readWorkbook(file).flatMap(rowsOf)) {
    const tags = tagsOf(row);
    const known = list.get(row.zip)?.tags ?? tags;
    if (known.join(' ') !== tags.join(' ')) {
      throw new Error(`it has two types for ${row.zip}`);
    }
    const { officeZip, officeState } = row;
    list.set(row.zip, { tags, officeZip, officeState });
  }
  if (list.size === 0) {
    throw new Error('it has no ZIP codes');
  }
  return list;
}

/** Downloads the newest list that the page links to. */
export async function getPostalList(page: string): Promise<PostalList> {
  const html = await (await request(page)).text();
  const link = /href="(?<link>[^"]*\/zip_locale_detail\.xlsx)"/iu.exec(html)
    ?.groups?.['link'];
  if (link === undefined) {
    throw new Error(
      `${page} has no link to the list of ZIP codes. Your database still has its old data. Report it at https://github.com/BlueRival/zipcodekit/issues`,
    );
  }
  const { href } = new URL(link, page);
  const file = Buffer.from(await (await request(href)).arrayBuffer());
  try {
    return readPostalList(file);
  } catch (caught) {
    throw new Error(
      `The list of ZIP codes at ${href} cannot be read: ${messageOf(caught)}. Your database still has its old data. Report it at https://github.com/BlueRival/zipcodekit/issues`,
      { cause: caught },
    );
  }
}
