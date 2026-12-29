// manifest.json: what a data release says about itself. The builder writes it, and the command
// reads it before it downloads anything else.

import { z } from 'zod';
import { FORMAT, type Part } from './records.ts';

const MAX_TEXT = 300;

const text = z.string().min(1).max(MAX_TEXT);
const sha256 = z.string().regex(/^[\da-f]{64}$/u);

/** A file of a source that the data is made from. */
export const sourceSchema = z.strictObject({
  name: text,
  /** The year whose borders the source describes. */
  vintage: z.string().regex(/^\d{4}$/u),
  url: z.url({ protocol: /^https$/u }),
  sha256,
  license: text,
  credit: text,
});

const fileSchema = z
  .strictObject({
    file: z.string().regex(/^[a-z]+\.ndjson\.gz$/u),
    records: z.int().min(1),
    bytes: z.int().min(1),
    sha256,
    /** The names of the sources of each field. Format 1 has one name. */
    fields: z
      .record(text, z.union([text, z.array(text).min(1).readonly()]))
      .readonly(),
  })
  .readonly();

export type DataFile = z.output<typeof fileSchema>;

const files = {
  points: fileSchema,
  states: fileSchema,
  counties: fileSchema,
  boundaries: fileSchema,
} satisfies Record<Part, typeof fileSchema>;

export const manifestSchema = z
  .strictObject({
    // The data that is out has format 1.
    format: z.union([z.literal(1), z.literal(FORMAT)]),
    year: z.int().min(2020).max(2100),
    /** Counts the releases of a year. The first has no number. */
    revision: z.int().min(1).default(1),
    files: z.strictObject(files).readonly(),
    sources: z.record(text, sourceSchema.readonly()).readonly(),
  })
  .readonly();

export type Manifest = z.output<typeof manifestSchema>;
