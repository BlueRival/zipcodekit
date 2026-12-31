// The type of each ZIP, from a list that has the class the Postal Service gives it.

import { z } from 'zod';
import { parseWith } from '../src/parse.ts';
import { type PointRecord, tagsSchema } from '../src/records.ts';
import { byText, linesOf, valuesOf } from './csv.mts';
import { readTable } from './tables.mts';

type Tags = PointRecord['tags'];

const zip = z.string().regex(/^\d{5}$/u);

const typeSchema = z.object({
  ZIP: zip,
  TAGS: z
    .string()
    .min(1)
    .transform(text => parseWith(tagsSchema, text.split(' '), 'TAGS')),
});

/** The type of each ZIP that the table types.txt lists. */
export const readTypes = (text: string): ReadonlyMap<string, Tags> =>
  new Map(readTable(text, typeSchema).map(row => [row.ZIP, row.TAGS]));

const listedSchema = z.object({
  ZipCode: zip,
  City: z.string().min(1),
  // Empty for a ZIP that is none of the others.
  Classification: z.enum(['', 'P', 'U', 'M']),
});

const TYPES = {
  '': 'standard',
  P: 'po-box',
  U: 'single-organization',
  M: 'military',
} as const satisfies Record<
  z.output<typeof listedSchema>['Classification'],
  string
>;

// The place of military mail starts with its system, as in "APO AE".
const SYSTEM = /^(?:APO|FPO|DPO)\b/u;

function tagsText({
  City: city,
  Classification: letter,
}: z.output<typeof listedSchema>): string {
  const [system] = letter === 'M' ? (SYSTEM.exec(city) ?? []) : [];
  return system === undefined
    ? TYPES[letter]
    : `${TYPES[letter]} ${system.toLowerCase()}`;
}

/** The table types.txt: the tags of each ZIP on the list, a CSV file with one or more lines for each. */
export function typeTable(list: string): string {
  const [first = '', ...lines] = linesOf(list.replace(/^\uFEFF/u, ''));
  const columns = valuesOf(first);
  const types = new Map<string, string>();
  for (const line of lines) {
    const values = valuesOf(line);
    const row = parseWith(
      listedSchema,
      Object.fromEntries(columns.map((column, at) => [column, values[at]])),
      `The list of types does not fit: ${line}`,
    );
    const tags = tagsText(row);
    if ((types.get(row.ZipCode) ?? tags) !== tags) {
      throw new Error(`The list has two types for ${row.ZipCode}.`);
    }
    types.set(row.ZipCode, tags);
  }
  const rows = [...types]
    .toSorted(([one], [other]) => byText(one, other))
    .map(([id, tags]) => `${id}|${tags}`);
  return `${['ZIP|TAGS', ...rows].join('\n')}\n`;
}
