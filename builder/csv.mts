// Reads the lines and the values of a CSV file, and orders text.

// A value: in quotes, or up to the next comma.
const VALUE = /(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/gu;

export const linesOf = (text: string): readonly string[] =>
  text.split(/\r?\n/u).filter(line => line !== '');

export const valuesOf = (line: string): readonly string[] =>
  [...line.matchAll(VALUE)].map(([, quoted, plain]) => quoted ?? plain ?? '');

export const byText = (one: string, other: string): number =>
  one < other ? -1 : Number(one > other);
