// Reads the text of an Excel workbook (.xlsx): a ZIP archive of XML files. It knows only what a
// plain table needs: the sheets, their rows, and the text of each cell.

import { inflateRawSync } from 'node:zlib';

/** A row: the text of each cell by the letters of its column. An empty cell is absent. */
export type Row = ReadonlyMap<string, string>;

// The numbers of the ZIP format: https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT
const END = 0x06054b50;
const END_BYTES = 22;
const END_COUNT = 10;
const END_START = 16;
const ENTRY = 0x02014b50;
const ENTRY_BYTES = 46;
const ENTRY_METHOD = 10;
const ENTRY_PACKED = 20;
const ENTRY_NAME = 28;
const ENTRY_EXTRA = 30;
const ENTRY_COMMENT = 32;
const ENTRY_LOCAL = 42;
const LOCAL_BYTES = 30;
const LOCAL_NAME = 26;
const LOCAL_EXTRA = 28;
const DEFLATED = 8;
// Stops a file that would fill the memory.
const MAX_BYTES = 300_000_000;

type Bytes = Readonly<Buffer>;

function unpack(file: Bytes, entry: number): string {
  const local = file.readUInt32LE(entry + ENTRY_LOCAL);
  const start =
    local +
    LOCAL_BYTES +
    file.readUInt16LE(local + LOCAL_NAME) +
    file.readUInt16LE(local + LOCAL_EXTRA);
  const packed = file.subarray(
    start,
    start + file.readUInt32LE(entry + ENTRY_PACKED),
  );
  const data =
    file.readUInt16LE(entry + ENTRY_METHOD) === DEFLATED
      ? inflateRawSync(packed, { maxOutputLength: MAX_BYTES })
      : packed;
  return data.toString('utf8');
}

// Where the end record of the archive is. A comment may follow it.
function endOf(file: Bytes): number {
  let end = file.length - END_BYTES;
  while (end >= 0 && file.readUInt32LE(end) !== END) {
    end -= 1;
  }
  if (end < 0) {
    throw new Error('it is not an Excel workbook');
  }
  return end;
}

/** The files in the archive: the name of each, and a function that gives its text. */
function openArchive(file: Bytes): ReadonlyMap<string, () => string> {
  const end = endOf(file);
  const files = new Map<string, () => string>();
  let at = file.readUInt32LE(end + END_START);
  for (let left = file.readUInt16LE(end + END_COUNT); left > 0; left -= 1) {
    const entry = at;
    if (file.readUInt32LE(entry) !== ENTRY) {
      throw new Error('its table of contents is damaged');
    }
    const name = entry + ENTRY_BYTES;
    const nameEnd = name + file.readUInt16LE(entry + ENTRY_NAME);
    files.set(file.toString('utf8', name, nameEnd), () => unpack(file, entry));
    at =
      nameEnd +
      file.readUInt16LE(entry + ENTRY_EXTRA) +
      file.readUInt16LE(entry + ENTRY_COMMENT);
  }
  return files;
}

const CHARACTERS: Readonly<Record<string, string>> = {
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&apos;': "'",
  '&amp;': '&',
};

// The text of all <t> elements, without the spaces that fill a column.
const textIn = (xml: string): string =>
  [...xml.matchAll(/<t(?: [^>]*)?>(?<text>[^<]*)<\/t>/gu)]
    .map(({ groups }) => groups?.['text'] ?? '')
    .join('')
    .replaceAll(/&(?:lt|gt|quot|apos|amp);/gu, found => CHARACTERS[found] ?? '')
    .trim();

const CELL = /<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>(.*?)<\/c>)/gsu;

// A shared cell has the number of a text, and the others the text itself.
function textOf(
  about: string,
  inside: string,
  shared: readonly string[],
): string {
  const [, value] = /<v>([^<]*)<\/v>/u.exec(inside) ?? [];
  if (value === undefined) {
    return textIn(inside);
  }
  return about.includes('t="s"') ? (shared[Number(value)] ?? '') : value.trim();
}

function rowOf(xml: string, shared: readonly string[]): Row {
  const row = new Map<string, string>();
  for (const [, column = '', about = '', inside = ''] of xml.matchAll(CELL)) {
    const text = textOf(about, inside, shared);
    if (text !== '') {
      row.set(column, text);
    }
  }
  return row;
}

/** The rows of each sheet of a workbook. */
export function readWorkbook(file: Bytes): readonly (readonly Row[])[] {
  const files = openArchive(file);
  const shared = [
    ...(files.get('xl/sharedStrings.xml')?.() ?? '').matchAll(
      /<si>(?<item>.*?)<\/si>/gsu,
    ),
  ].map(({ groups }) => textIn(groups?.['item'] ?? ''));
  return [...files]
    .filter(([name]) => /^xl\/worksheets\/[^/]+\.xml$/u.test(name))
    .map(([, read]) =>
      [...read().matchAll(/<row [^>]*[^/>]>(?<cells>.*?)<\/row>/gsu)].map(
        ({ groups }) => rowOf(groups?.['cells'] ?? '', shared),
      ),
    );
}
