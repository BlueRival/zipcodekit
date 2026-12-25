// Where the data goes, from what a person types.

import { z } from 'zod';
import type { Tables } from './connector.ts';
import { type Part, PARTS } from './records.ts';

// PostgreSQL cuts a longer name off, and a connector adds to the name of a table for its indexes.
const MAX_NAME = 63;
const MAX_TABLE = 48;

const nameSchema = z
  .string()
  .regex(
    /^[a-z_][\w-]*$/iu,
    'A name has only letters, digits, _ and -, and starts with a letter or _.',
  )
  .max(MAX_NAME);

const tableSchema = nameSchema
  .max(MAX_TABLE)
  .refine(
    name => !name.toLowerCase().startsWith('zipcodekit'),
    'Names that start with zipcodekit are those of the tool itself. Choose another.',
  );

const pairSchema = z.tuple(
  [z.enum(PARTS), tableSchema],
  'Give each name as part=name, for example points=zip_points.',
);

const isOnce = (name: string, place: number, all: readonly string[]): boolean =>
  all.indexOf(name) === place;

// points=zip_points,states=zip_states
const tablesSchema = z
  .string()
  .transform(text => text.split(',').map(pair => pair.trim().split('=')))
  .pipe(z.array(pairSchema))
  .refine(
    pairs => pairs.map(([part]) => part).every(isOnce),
    'A part is named twice.',
  )
  .refine(
    pairs => pairs.map(([, name]) => name.toLowerCase()).every(isOnce),
    'Two parts have the same name.',
  )
  .transform((pairs): Tables => Object.fromEntries(pairs));

/** The options of a destination, as a person types them. */
export const destinationSchema = z
  .strictObject({
    database: nameSchema.optional(),
    schema: nameSchema.optional(),
    tables: tablesSchema.optional(),
  })
  .readonly();

/** Refuses a name for a part that is not asked for: it would change nothing. */
export function refuseUnusedNames(
  tables: Tables = {},
  asked: readonly Part[],
): void {
  const unused = PARTS.filter(
    part => tables[part] !== undefined && !asked.includes(part),
  );
  if (unused.length > 0) {
    throw new Error(
      `--tables names ${unused.join(', ')}, which --include leaves out.`,
    );
  }
}
