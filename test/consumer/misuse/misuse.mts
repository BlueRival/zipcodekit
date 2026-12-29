// Wrong uses of zipcodekit that must not compile. Each ends with a comment that says so,
// and lint/must-not-compile.mts checks that the compiler reports an error on each such line
// and on no other. It is type checked, never run.

import { type Batch, ConnectorError, type Part, type Tag } from 'zipcodekit';

export const part: Part = 'cities'; // does not compile: there is no such part
export const tag: Tag = 'corporate'; // does not compile: there is no such tag
export const error = new ConnectorError('broken', 'text'); // does not compile: no such code

export function change(batch: Batch): void {
  batch.records.length = 0; // does not compile: a connector does not change the records
}
