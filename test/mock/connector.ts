// A mock connector: a database in memory. It proves that the test kit can be passed, and
// stands in for a database in the tests of the command.

import {
  type Batch,
  type Connector,
  ConnectorError,
  type Dataset,
  type Destination,
  type Load,
  type Part,
  PARTS,
  type Tables,
} from '../../src/index.ts';
import type { DatabaseTarget, Place, Queries } from '../../src/test-kit.ts';

interface Table {
  /** The part it holds, or undefined for a table of another program. */
  readonly part: Part | undefined;
}

interface Live {
  readonly year: number;
  readonly batches: readonly Batch[];
}

/** What the mock database holds. */
export interface Memory {
  readonly layout: 'mine' | 'newer';
  /** Its tables, by name, and the data that is live in them. */
  readonly prepared: Pick<Map<string, Table>, 'set' | 'get'>;
  readonly live: Pick<Map<string, Live>, 'get' | 'set'>;
  /** The connection whose load is running. */
  readonly running: Pick<
    Set<symbol>,
    'add' | 'clear' | 'delete' | 'has' | 'size' | 'values'
  >;
  /** The connections that broke. */
  readonly broken: Pick<Set<symbol>, 'add' | 'has'>;
  /** The ZIPs that the table of a person points at. */
  readonly references: Pick<Set<string>, 'add' | 'values'>;
  /** The renewals that will fail. */
  readonly failing: Pick<Set<string>, 'add' | 'delete' | 'has'>;
}

export const emptyMemory = (): Memory => ({
  layout: 'mine',
  prepared: new Map(),
  live: new Map(),
  running: new Set(),
  broken: new Set(),
  references: new Set(),
  failing: new Set(),
});

function refuseNewer({ layout }: Readonly<Pick<Memory, 'layout'>>): void {
  if (layout === 'newer') {
    throw new ConnectorError('newer_layout', 'Update the connector.');
  }
}

const isIn = ({ lon, lat }: Place, ring: readonly (readonly number[])[]) => {
  const lons = ring.map(([x = 0]) => x);
  const lats = ring.map(([, y = 0]) => y);
  return (
    lon > Math.min(...lons) &&
    lon < Math.max(...lons) &&
    lat > Math.min(...lats) &&
    lat < Math.max(...lats)
  );
};

// Good enough for the squares and the short distances of the test kit.
const KILOMETERS_PER_DEGREE = 111;
const distance = (one: Place, other: Place): number =>
  Math.hypot(one.lon - other.lon, one.lat - other.lat) * KILOMETERS_PER_DEGREE;

const namesOf = (tables: Tables = {}): Readonly<Record<Part, string>> => ({
  points: 'points',
  states: 'states',
  counties: 'counties',
  boundaries: 'boundaries',
  ...tables,
});

type Names = Readonly<Record<Part, string>>;

const inDatabase = (names: Names, database: string | undefined): Names =>
  database === undefined
    ? names
    : {
        points: `${database}.${names.points}`,
        states: `${database}.${names.states}`,
        counties: `${database}.${names.counties}`,
        boundaries: `${database}.${names.boundaries}`,
      };

export function queriesOf(read: () => Memory, tables?: Tables): Queries {
  const names = namesOf(tables);
  const batches = (part: Part): readonly Batch[] =>
    read().live.get(names[part])?.batches ?? [];
  const points = () =>
    batches('points').flatMap(batch =>
      batch.part === 'points' ? batch.records : [],
    );
  return {
    async zip(zip) {
      const found = points().find(record => record.zip === zip);
      return await Promise.resolve(
        found === undefined ? undefined : { lon: found.lon, lat: found.lat },
      );
    },
    async tags(zip) {
      return await Promise.resolve(
        points().find(record => record.zip === zip)?.tags,
      );
    },
    async inState(state) {
      return await Promise.resolve(
        batches('states')
          .flatMap(batch => (batch.part === 'states' ? batch.records : []))
          .filter(record => record.state === state)
          .map(record => record.zip),
      );
    },
    async near(place, kilometers) {
      return await Promise.resolve(
        points()
          .filter(record => distance(record, place) <= kilometers)
          .toSorted((a, b) => distance(a, place) - distance(b, place))
          .map(record => record.zip),
      );
    },
    async at(place) {
      return await Promise.resolve(
        batches('boundaries')
          .flatMap(batch => (batch.part === 'boundaries' ? batch.records : []))
          .filter(({ geometry }) =>
            geometry.coordinates.some(
              ([outer = [], ...holes]) =>
                isIn(place, outer) && !holes.some(hole => isIn(place, hole)),
            ),
          )
          .map(record => record.zip),
      );
    },
  };
}

interface Connection {
  readonly connection: symbol;
  readonly tables: Readonly<Record<Part, string>>;
}

const RENEW_MS = 30_000;

// Keeps the lock of a load, as a database does whose locks run out.
function renewing(memory: Memory, connection: symbol): NodeJS.Timeout {
  return setInterval(() => {
    if (!memory.failing.delete('renewal') && memory.running.size === 0) {
      memory.running.add(connection);
    }
  }, RENEW_MS).unref();
}

const zipsIn = (batches: readonly Batch[]): readonly string[] =>
  batches.flatMap(({ records }) => records.map(({ zip }) => zip));

// What a database checks before new data goes live.
function check(
  memory: Memory,
  connection: symbol,
  written: readonly Batch[],
): void {
  if (memory.broken.has(connection)) {
    throw new ConnectorError('unreachable', 'The connection broke.');
  }
  if (!memory.running.has(connection)) {
    throw new ConnectorError('busy', 'The lock of this load ran out.');
  }
  const zips = zipsIn(written);
  if ([...memory.references.values()].some(zip => !zips.includes(zip))) {
    throw new ConnectorError('in_use', 'Something points at a ZIP.');
  }
}

const isLine = (batch: Batch): boolean =>
  batch.part === 'boundaries' &&
  batch.records.some(({ geometry }) =>
    geometry.coordinates.flat().some(ring => ring.length < 4),
  );

function beginLoad(
  memory: Memory,
  { connection, tables }: Connection,
  { year, parts }: Dataset,
): Load {
  const written: Batch[] = [];
  const state = { isLive: false };
  const timer = renewing(memory, connection);
  return {
    async write(batch) {
      if (isLine(batch)) {
        throw new Error('A boundary is a line.');
      }
      written.push(batch);
      await Promise.resolve();
    },
    async commit() {
      if (!state.isLive) {
        check(memory, connection, written);
      }
      state.isLive = true;
      clearInterval(timer);
      for (const part of parts) {
        const batches = written.filter(batch => batch.part === part);
        memory.live.set(tables[part], { year, batches });
      }
      memory.running.delete(connection);
      await Promise.resolve();
    },
    async rollback() {
      clearInterval(timer);
      written.length = 0;
      memory.running.delete(connection);
      await Promise.resolve();
    },
  };
}

export function mockConnector(
  memory: Memory,
  { database, tables: chosen }: Destination = {},
): Connector {
  const connection = Symbol('connection');
  const shown = namesOf(chosen);
  const tables = inDatabase(shown, database);
  const missing = (parts: readonly Part[]): readonly Part[] => {
    refuseNewer(memory);
    return parts.filter(part => {
      const table = memory.prepared.get(tables[part]);
      if (table !== undefined && table.part !== part) {
        throw new ConnectorError('name_taken', 'It holds another part.');
      }
      return table === undefined;
    });
  };
  return {
    parts: PARTS,
    tables: shown,
    async plan(parts) {
      return await Promise.resolve(
        missing(parts).map(part => `make ${tables[part]}`),
      );
    },
    async prepare(parts) {
      for (const part of missing(parts)) {
        memory.prepared.set(tables[part], { part });
      }
      await Promise.resolve();
    },
    async live() {
      return await Promise.resolve(
        Object.fromEntries(
          PARTS.flatMap(part => {
            const live = memory.live.get(tables[part]);
            return live === undefined ? [] : [[part, live.year]];
          }),
        ),
      );
    },
    async begin(dataset) {
      if (missing(dataset.parts).length > 0) {
        throw new ConnectorError('not_prepared', 'Run prepare first.');
      }
      if (memory.running.size > 0) {
        throw new ConnectorError('busy', 'Another load is running.');
      }
      memory.running.add(connection);
      return await Promise.resolve(
        beginLoad(memory, { connection, tables }, dataset),
      );
    },
    async close() {
      memory.running.delete(connection);
      await Promise.resolve();
    },
  };
}

const OTHER = 'other-zips';

const refuse = async (code: 'denied' | 'unreachable'): Promise<never> =>
  await Promise.reject(new ConnectorError(code, 'The mock refuses this.'));

/** The mock database as the test kit wants it. */
export function mockTarget(): DatabaseTarget {
  let memory = emptyMemory();
  const recordsIn = (table: string): readonly object[] =>
    (memory.live.get(table)?.batches ?? []).flatMap(
      ({ records }): readonly object[] => records,
    );
  return {
    async connect(destination) {
      return destination?.database === 'nowhere'
        ? await refuse('denied')
        : await Promise.resolve(mockConnector(memory, destination));
    },
    async connectTo(url) {
      if (url === 'mock://nowhere:secret') {
        return await refuse('unreachable');
      }
      return url === `mock://${OTHER}`
        ? await Promise.resolve(mockConnector(memory, { database: OTHER }))
        : await refuse('denied');
    },
    nowhere: 'mock://nowhere:secret',
    wrongPassword: () => 'mock://wrong',
    async reset() {
      memory = emptyMemory();
      await Promise.resolve();
    },
    async markNewer() {
      memory = { ...memory, layout: 'newer' };
      await Promise.resolve();
    },
    records: async part => await Promise.resolve(recordsIn(part)),
    async runPlan(steps) {
      for (const step of steps) {
        const part = PARTS.find(name => step === `make ${name}`);
        memory.prepared.set(step.replace('make ', ''), { part });
      }
      await Promise.resolve();
    },
    async addForeignPoints() {
      const foreign = { part: undefined };
      memory.prepared.set('points', foreign);
      return await Promise.resolve(
        async () =>
          await Promise.resolve(memory.prepared.get('points') === foreign),
      );
    },
    elsewhere: {
      destination: { database: OTHER, tables: { points: 'order' } },
      url: () => `mock://${OTHER}`,
      make: async () => {
        await Promise.resolve();
      },
      remove: async () => {
        await Promise.resolve();
      },
      zips: async () =>
        await Promise.resolve(
          zipsIn(memory.live.get(`${OTHER}.order`)?.batches ?? []),
        ),
    },
    refusedDestinations: [
      { destination: { database: 'nowhere' }, code: 'denied' },
    ],
    async addView() {
      return await Promise.resolve(
        async () =>
          await Promise.resolve(
            zipsIn(memory.live.get('points')?.batches ?? []),
          ),
      );
    },
    async addReference(zip) {
      await Promise.resolve(memory.references.add(zip));
    },
    async cutLoad() {
      for (const connection of memory.running.values()) {
        memory.broken.add(connection);
      }
      memory.running.clear();
      await Promise.resolve();
    },
    lock: {
      renewedEvery: RENEW_MS,
      expire: async () => {
        memory.running.clear();
        await Promise.resolve();
      },
      failNextRenewal() {
        memory.failing.add('renewal');
        return () => !memory.failing.has('renewal');
      },
    },
    badBoundary: 'is a line',
    queries: queriesOf(() => memory),
    queriesOf: tables => queriesOf(() => memory, tables),
  };
}
