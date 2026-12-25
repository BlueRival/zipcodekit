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
import type { Place, Queries, TestTarget } from '../../src/test-kit.ts';

interface Table {
  readonly part: Part;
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
  readonly running: Pick<Set<symbol>, 'add' | 'delete' | 'size'>;
}

export const emptyMemory = (): Memory => ({
  layout: 'mine',
  prepared: new Map(),
  live: new Map(),
  running: new Set(),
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

function beginLoad(
  memory: Memory,
  { connection, tables }: Connection,
  { year, parts }: Dataset,
): Load {
  const written: Batch[] = [];
  return {
    async write(batch) {
      written.push(batch);
      await Promise.resolve();
    },
    async commit() {
      for (const part of parts) {
        const batches = written.filter(batch => batch.part === part);
        memory.live.set(tables[part], { year, batches });
      }
      memory.running.delete(connection);
      await Promise.resolve();
    },
    async rollback() {
      written.length = 0;
      memory.running.delete(connection);
      await Promise.resolve();
    },
  };
}

export function mockConnector(
  memory: Memory,
  { tables: chosen }: Destination = {},
): Connector {
  const connection = Symbol('connection');
  const tables = namesOf(chosen);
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
    tables,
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

/** The mock database as the test kit wants it. */
export function mockTarget(): TestTarget {
  let memory = emptyMemory();
  return {
    async connect(destination) {
      return await Promise.resolve(mockConnector(memory, destination));
    },
    async reset() {
      memory = emptyMemory();
      await Promise.resolve();
    },
    async markNewer() {
      memory = { ...memory, layout: 'newer' };
      await Promise.resolve();
    },
    queries: queriesOf(() => memory),
    queriesOf: tables => queriesOf(() => memory, tables),
  };
}
