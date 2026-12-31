// The command, from what a person types to what is in the database: with a mock connector, and
// a data release on a server of the test.

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { afterEach, beforeEach, describe, it } from 'vitest';
import { z } from 'zod';
import { HELP, runCommand } from '../../src/command.ts';
import { getFile, getManifest } from '../../src/download.ts';
import { type Connector, type Destination, PARTS } from '../../src/index.ts';
import { mockTarget } from '../mock/connector.ts';
import { LIST_COLUMNS, workbookOf } from '../mock/workbook.ts';

const URL_OF_DATABASE = 'mock://user:secret@host/zips';

const areas = { landM2: 1, waterM2: 0 };
const LINES = {
  points: [{ zip: '80001', lon: -105, lat: 40, ...areas, tags: ['standard'] }],
  states: [
    { zip: '80001', state: 'CO', fips: '08', name: 'Colorado', ...areas },
  ],
  counties: [
    { zip: '80001', county: '08059', name: 'A', state: 'CO', ...areas },
  ],
  boundaries: [
    {
      zip: '80001',
      geometry: {
        type: 'MultiPolygon',
        coordinates: [
          [
            [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 0],
            ],
          ],
        ],
      },
    },
  ],
};

// The Postal Service's list: a type for the ZIP of the data, and four ZIPs that only the list has.
const LIST = [
  LIST_COLUMNS,
  ['80001', 'P', 'ARVADA', 'CO', '80001'],
  ['80002', 'U', 'ARVADA', 'CO', '80001'],
  ['80003', '', 'ARVADA', 'WY', '80001'],
  ['09002', 'M', 'APO', 'CO', '80001'],
  ['99999', '', 'NOWHERE', 'AK', '99998'],
];

const sha256 = (data: Readonly<Buffer> | string): string =>
  createHash('sha256').update(data).digest('hex');

// The files of a data release, by name.
function releaseFiles(
  lines: Readonly<Record<string, readonly object[]>>,
): Map<string, Buffer> {
  const files = new Map<string, Buffer>();
  const described: Record<string, object> = {};
  for (const part of PARTS) {
    const text = (lines[part] ?? [])
      .map(line => `${JSON.stringify(line)}\n`)
      .join('');
    const data = gzipSync(text);
    const file = `${part}.ndjson.gz`;
    files.set(file, data);
    described[part] = {
      file,
      records: 1,
      bytes: data.length,
      sha256: sha256(data),
      fields: { zip: ['points', 'places'] },
    };
  }
  const manifest = {
    format: 2,
    year: 2026,
    revision: 1,
    files: described,
    sources: {},
  };
  files.set('manifest.json', Buffer.from(JSON.stringify(manifest)));
  files.set('list', Buffer.from('<a href="/x/Zip_Locale_Detail.xlsx">'));
  files.set('x/Zip_Locale_Detail.xlsx', workbookOf(LIST));
  return files;
}

let folder = '';
let status = 200;
let files = releaseFiles(LINES);
let manifestSha256 = '';
let printed: string[] = [];
let destination: Destination | undefined;
let target = mockTarget();

const server = createServer((request, response) => {
  const data = files.get((request.url ?? '').slice(1));
  response.writeHead(data === undefined ? 404 : status).end(data);
});

function serve(next: ReturnType<typeof releaseFiles>): void {
  files = next;
  manifestSha256 = sha256(files.get('manifest.json') ?? Buffer.alloc(0));
}

beforeEach(async () => {
  target = mockTarget();
  printed = [];
  status = 200;
  serve(releaseFiles(LINES));
  folder = mkdtempSync(join(tmpdir(), 'zipcodekit-'));
  await new Promise<void>(resolve => {
    server.listen(0, '127.0.0.1', resolve);
  });
});

afterEach(async () => {
  rmSync(folder, { recursive: true });
  await new Promise(resolve => {
    server.close(resolve);
  });
});

const address = (): string => {
  const { port } = z.object({ port: z.number() }).parse(server.address());
  return `http://127.0.0.1:${String(port)}/`;
};

// Types a line, with changes to the connector when a test needs them.
async function type(
  line: string,
  change: Partial<Connector> = {},
): Promise<void> {
  await runCommand({
    args: line.split(' ').filter(word => word !== ''),
    env: { ZIPCODEKIT_URL: URL_OF_DATABASE },
    version: '1.4.2',
    find: async name => {
      assert.equal(name, 'mock');
      return await Promise.resolve(async (url, given) => {
        assert.equal(url, URL_OF_DATABASE);
        destination = given;
        return { ...(await target.connect(given)), ...change };
      });
    },
    release: { url: address(), manifestSha256 },
    postalServicePage: `${address()}list`,
    folder,
    print: text => {
      printed.push(text);
    },
  });
}

const fail = (what: string) => async (): Promise<never> =>
  await Promise.reject(new Error(what));

// A database that fails in every step of a load.
const beginBroken = async (): ReturnType<Connector['begin']> =>
  await Promise.resolve({
    write: fail('disk full'),
    commit: fail('commit'),
    rollback: fail('undo'),
  });

const live = async (): ReturnType<Connector['live']> =>
  await (await target.connect()).live();

describe('zipcodekit load', () => {
  it('loads points, states and counties when nothing else is asked', async () => {
    await type('load --to mock');
    assert.deepEqual(await live(), {
      points: 2026,
      states: 2026,
      counties: 2026,
    });
    assert.deepEqual(await target.queries.zip('80001'), { lon: -105, lat: 40 });
    assert.equal(printed.at(-1), 'Done. The data of 2026 is live.');
  });

  it('takes the types from the Postal Service, and adds the ZIPs only it has', async () => {
    const records: object[] = [];
    await type('load --to mock --include points,states,counties,boundaries', {
      begin: async () =>
        await Promise.resolve({
          write: async batch => {
            records.push(...batch.records);
            await Promise.resolve();
          },
          commit: async () => {
            await Promise.resolve();
          },
          rollback: fail('undo'),
        }),
    });
    const place = { lon: -105, lat: 40 };
    const none = { landM2: 0, waterM2: 0 };
    const [state, county] = [LINES.states[0], LINES.counties[0]];
    assert.deepEqual(records, [
      { zip: '80001', ...place, ...areas, tags: ['po-box'] },
      { zip: '80002', ...place, ...none, tags: ['single-organization'] },
      { zip: '80003', ...place, ...none, tags: ['standard'] },
      { zip: '09002', ...place, ...none, tags: ['military', 'apo'] },
      state,
      { ...state, ...none, zip: '80002' },
      county,
      { ...county, ...none, zip: '80002' },
      ...LINES.boundaries,
    ]);
  });

  it('stops when the list is not there or not readable, and leaves the live data', async () => {
    await type('load --to mock');
    files.set('x/Zip_Locale_Detail.xlsx', Buffer.from('<html>'));
    await assert.rejects(
      type('load --to mock'),
      /cannot be read: it is not an Excel workbook\. Your database still has its old data/u,
    );
    files.set('list', Buffer.from('<html>'));
    await assert.rejects(type('load --to mock --include states'), /no link/u);
    assert.deepEqual(await target.queries.inState('CO'), ['80001', '80002']);
  });

  it('needs no list for the boundaries alone', async () => {
    files.delete('list');
    await type('load --to mock --include boundaries');
    assert.deepEqual(await live(), { boundaries: 2026 });
  });

  it('loads only the parts that are asked for', async () => {
    await type('load --to mock --include boundaries,points');
    assert.deepEqual(await live(), { points: 2026, boundaries: 2026 });
  });

  it('refuses a part that the database cannot hold, before any change', async () => {
    await assert.rejects(
      type('load --to mock --include boundaries', { parts: ['points'] }),
      /mock cannot hold: boundaries/u,
    );
    assert.deepEqual(await live(), {});
  });

  it('refuses a file that was changed, and leaves the live data', async () => {
    await type('load --to mock');
    files.set('states.ndjson.gz', gzipSync('{}'));
    await assert.rejects(
      type('load --to mock'),
      /states\.ndjson\.gz is damaged/u,
    );
    assert.deepEqual(await target.queries.inState('CO'), ['80001', '80002']);
  });

  it('refuses a manifest that is not the one of this version', async () => {
    files.set('manifest.json', Buffer.from('{}'));
    await assert.rejects(type('load --to mock'), /manifest\.json is damaged/u);
  });

  it('refuses a release that is not there', async () => {
    files.clear();
    await assert.rejects(type('load --to mock'), /status 404/u);
  });

  it('refuses a server that sends nothing, or is not there', async () => {
    status = 204;
    await assert.rejects(
      getFile(
        { url: address(), manifestSha256 },
        { file: 'points.ndjson.gz', sha256: '' },
        folder,
      ),
      /points\.ndjson\.gz is empty/u,
    );
    await assert.rejects(
      getManifest({ url: 'http://127.0.0.1:1/', manifestSha256 }),
      /does not answer/u,
    );
  });

  it('takes a load back when a file has too few records', async () => {
    serve(releaseFiles({ ...LINES, counties: [] }));
    await assert.rejects(type('load --to mock'), /0 records, not 1/u);
    assert.deepEqual(await live(), {});
  });

  it('reports the first failure when the undo fails too', async () => {
    await assert.rejects(
      type('load --to mock', { begin: beginBroken }),
      /disk full/u,
    );
    assert.match(printed.at(-1) ?? '', /The next load removes it/u);
  });

  it('with --data-only it needs the structure, and does not make it', async () => {
    await assert.rejects(
      type('load --to mock --data-only'),
      /does not have the structure/u,
    );
    await (await target.connect()).prepare(PARTS);
    await type('load --to mock --data-only');
    assert.deepEqual(await target.queries.inState('CO'), ['80001', '80002']);
  });
});

describe('the destination', () => {
  it('reaches the connector as the person typed it', async () => {
    await type(
      'load --to mock --include points --database geo --schema Shared --tables points=my-zips',
    );
    assert.deepEqual(destination, {
      database: 'geo',
      schema: 'Shared',
      tables: { points: 'my-zips' },
    });
    assert.ok(printed.includes('Loading points into my-zips, 1 records'));
    assert.deepEqual(await live(), {});
    await type('plan --to mock --include points --tables points=zips');
    assert.equal(printed.at(-1), 'make zips');
  });

  it.each([
    ['--tables zip_points', /part=name/u],
    ['--tables zips=points', /tables/u],
    ['--tables points=a,points=b', /A part is named twice/u],
    ['--tables points=a,states=A', /Two parts have the same name/u],
    ['--tables points=zipcodekit_loading_states', /those of the tool itself/u],
    ['--tables points=a;drop', /only letters, digits/u],
    [`--tables points=${'a'.repeat(49)}`, /48/u],
    ['--tables boundaries=b', /names boundaries, which --include leaves out/u],
    ['--schema a.b', /only letters, digits/u],
    ['--database', /argument missing/u],
  ])('refuses %s before it connects', async (options, message) => {
    destination = undefined;
    await assert.rejects(type(`load --to mock ${options}`), message);
    assert.equal(destination, undefined);
  });
});

describe('zipcodekit plan', () => {
  it('prints what load would run, and then that nothing is left', async () => {
    await type('plan --to mock --include points,states');
    assert.deepEqual(printed, ['make points\n\nmake states']);
    await type('load --to mock --include points,states');
    await type('plan --to mock --include points,states');
    assert.equal(printed.at(-1), 'Nothing to do.');
  });
});

describe('the command line', () => {
  it('prints the help and the version', async () => {
    await type('--help');
    await type('--version');
    assert.deepEqual(printed, [HELP, '1.4.2']);
  });

  it('names everything that is wrong with a line', async () => {
    await assert.rejects(type(''), /Give a command[^]*Name the connector/u);
    await assert.rejects(type('load --to ../mock'), /only a-z, 0-9 and -/u);
    await assert.rejects(type('load --to mock --include zip'), /include/u);
    await assert.rejects(type('load all --to mock'), /Not understood: all/u);
  });
});

// The lines that the README and the project's page tell people to type, with the mock
// connector in place of the real one.
const documented = (file: string): readonly string[] =>
  [
    // A command over more than one line is one command.
    ...readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')
      .replaceAll(/ \\\n */gu, ' ')
      .matchAll(/^[^#`\n]*\bzipcodekit (?<line>(?:load|plan) .*)$/gmu),
  ].map(({ groups }) =>
    (groups?.['line'] ?? '').replace(/--to [a-z]+/u, '--to mock'),
  );

describe('the documentation', () => {
  it.each([
    ['README.md', 7],
    ['site/pages/zip-codes/page.md', 6],
    ['site/pages/overview/examples/loading.md', 12],
    ['site/pages/databases/page.md', 12],
  ])('shows only lines that work, in %s', async (file, count) => {
    const lines = documented(file);
    assert.equal(lines.length, count);
    for (const line of lines) {
      await type(line);
    }
    assert.equal(printed.at(-1), 'Done. The data of 2026 is live.');
  });
});
