// A mock connector: a database in memory. It proves that the test kit can be passed, and
// stands in for a database in the tests of the command.

import {
  type Batch,
  type Connector,
  ConnectorError,
  type Dataset,
  type Load,
  type Part,
  PARTS,
} from '../../src/index.ts';
import type { Place, Queries, TestTarget } from '../../src/test-kit.ts';

interface Live {
  readonly year: number;
  readonly batches: readonly Batch[];
}

/** What the mock database holds. */
export interface Memory {
  readonly layout: 'mine' | 'newer';
  readonly prepared: Pick<Set<Part>, 'add' | 'has'>;
  readonly live: Pick<Map<Part, Live>, 'get' | 'set' | 'entries'>;
  /** The connection whose load is running. */
  readonly running: Pick<Set<symbol>, 'add' | 'delete' | 'size'>;
}

export const emptyMemory = (): Memory => ({
  layout: 'mine',
  prepared: new Set(),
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

export function queriesOf(read: () => Memory): Queries {
  const batches = (part: Part): readonly Batch[] =>
    read().live.get(part)?.batches ?? [];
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

function beginLoad(
  memory: Memory,
  connection: symbol,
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
        memory.live.set(part, { year, batches });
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

export function mockConnector(memory: Memory): Connector {
  const connection = Symbol('connection');
  const missing = (parts: readonly Part[]): readonly Part[] => {
    refuseNewer(memory);
    return parts.filter(part => !memory.prepared.has(part));
  };
  return {
    parts: PARTS,
    async plan(parts) {
      return await Promise.resolve(missing(parts).map(part => `make ${part}`));
    },
    async prepare(parts) {
      for (const part of missing(parts)) {
        memory.prepared.add(part);
      }
      await Promise.resolve();
    },
    async live() {
      return await Promise.resolve(
        Object.fromEntries(
          [...memory.live.entries()].map(([part, { year }]) => [part, year]),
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
      return await Promise.resolve(beginLoad(memory, connection, dataset));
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
    async connect() {
      return await Promise.resolve(mockConnector(memory));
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
  };
}
