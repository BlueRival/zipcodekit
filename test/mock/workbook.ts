// Makes a small Excel workbook, as the Postal Service's list is one.

import { deflateRawSync } from 'node:zlib';

const LOCAL_BYTES = 30;
const ENTRY_BYTES = 46;
const END_BYTES = 22;

/** A ZIP archive with these files. The first is stored as it is, the others are packed. */
export function archiveOf(files: Readonly<Record<string, string>>): Buffer {
  const locals: Buffer[] = [];
  const entries: Buffer[] = [];
  let start = 0;
  for (const [index, [name, text]] of Object.entries(files).entries()) {
    const method = index === 0 ? 0 : 8;
    const data = method === 0 ? Buffer.from(text) : deflateRawSync(text);
    const local = Buffer.alloc(LOCAL_BYTES);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(name.length, 26);
    const entry = Buffer.alloc(ENTRY_BYTES);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(method, 10);
    entry.writeUInt32LE(data.length, 20);
    entry.writeUInt16LE(name.length, 28);
    entry.writeUInt32LE(start, 42);
    locals.push(local, Buffer.from(name), data);
    entries.push(entry, Buffer.from(name));
    start += LOCAL_BYTES + name.length + data.length;
  }
  const end = Buffer.alloc(END_BYTES);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(start, 16);
  return Buffer.concat([...locals, ...entries, end]);
}

const rowXml = (cells: readonly string[], index: number): string =>
  `<row r="${String(index + 1)}">${cells
    .map((text, at) => {
      const place = `${String.fromCodePoint(65 + at)}${String(index + 1)}`;
      return text === ''
        ? `<c r="${place}" s="1"/>`
        : `<c r="${place}" t="inlineStr"><is><t>${text}</t></is></c>`;
    })
    .join('')}</row>`;

/** A workbook with one sheet of these cells. */
export const workbookOf = (rows: readonly (readonly string[])[]): Buffer =>
  archiveOf({
    'xl/workbook.xml': '<workbook/>',
    'xl/worksheets/sheet1.xml': `<worksheet><sheetData>${rows
      .map(rowXml)
      .join('')}</sheetData></worksheet>`,
  });

export const LIST_COLUMNS = [
  'DELIVERY ZIPCODE',
  'ZIP CLASS CODE',
  'LOCALE NAME',
  'PHYSICAL STATE',
  'PHYSICAL ZIP',
];
