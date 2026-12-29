// The tests that every connector must pass, against a real database. They know no database and
// no test runner. A connector lists them with its own runner:
//
//   for (const { name, run } of connectorTests(target)) it(name, run);

import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import type { Connector, Dataset, Destination, Tables } from './connector.ts';
import type { Batch, Part, PointRecord, Ring } from './records.ts';

/** A place, in degrees. */
export interface Place {
  readonly lon: number;
  readonly lat: number;
}

/**
 * The questions that every database answers, as the connector documents them for the
 * people who use its tables.
 */
export interface Queries {
  /** The point of a ZIP. */
  zip(zip: string): Promise<Place | undefined>;
  /** The tags of a ZIP, in their order. */
  tags(zip: string): Promise<readonly string[] | undefined>;
  /** The ZIPs in a state, by its two letters. */
  inState(state: string): Promise<readonly string[]>;
  /** The ZIPs whose point is within a distance, the nearest first. */
  near(place: Place, kilometers: number): Promise<readonly string[]>;
  /** The ZIPs whose boundary holds the place. */
  at(place: Place): Promise<readonly string[]>;
}

/** A database that the tests may do anything to. */
export interface TestTarget {
  /** A new connection. */
  connect(destination?: Destination): Promise<Connector>;
  /** Empties the database, the tables of OTHER_TABLES included. */
  reset(): Promise<void>;
  /** Marks the structure as made by a newer version of the connector. */
  markNewer(): Promise<void>;
  readonly queries: Queries;
  /** The same questions, asked of tables with these names. */
  queriesOf(tables: Tables): Queries;
}

/** The names that the tests choose for the tables of a second destination. */
export const OTHER_TABLES = {
  points: 'other_points',
  states: 'other_states',
  counties: 'other_counties',
  boundaries: 'other_boundaries',
} as const satisfies Tables;

export interface ConnectorTest {
  readonly name: string;
  readonly run: () => Promise<void>;
}

// A square, counterclockwise, as an outer ring of GeoJSON is.
const square = (west: number, south: number, size: number): Ring => [
  [west, south],
  [west + size, south],
  [west + size, south + size],
  [west, south + size],
  [west, south],
];

const point = (zip: string, lon: number, lat: number): PointRecord => ({
  zip,
  lon,
  lat,
  landM2: 1000,
  waterM2: 10,
  tags: [],
});

const colorado = { state: 'CO', fips: '08', name: 'Colorado' };
const wyoming = { state: 'WY', fips: '56', name: 'Wyoming' };
const areas = { landM2: 500, waterM2: 5 };

const FIRST_YEAR = 2030;
const ALL: Dataset = {
  year: FIRST_YEAR,
  parts: ['points', 'states', 'counties', 'boundaries'],
};

// 80002 fills the hole of 80001, and has a second area to the east. 82001 is in two states.
const FIRST: readonly Batch[] = [
  {
    part: 'points',
    records: [
      { ...point('80001', -104.98, 39.98), tags: ['standard'] },
      { ...point('80002', -104.95, 39.95), tags: ['military', 'dpo'] },
      point('82001', -104.85, 41),
    ],
  },
  {
    part: 'states',
    records: [
      { zip: '80001', ...colorado, ...areas },
      { zip: '80002', ...colorado, ...areas },
      { zip: '82001', ...colorado, ...areas },
      { zip: '82001', ...wyoming, ...areas },
    ],
  },
  {
    part: 'counties',
    records: [
      {
        zip: '80001',
        county: '08059',
        name: "O'Brien County",
        state: 'CO',
        ...areas,
      },
      {
        zip: '82001',
        county: '56021',
        name: 'Laramie County',
        state: 'WY',
        ...areas,
      },
    ],
  },
  {
    part: 'boundaries',
    records: [
      {
        zip: '80001',
        geometry: {
          type: 'MultiPolygon',
          coordinates: [
            [
              square(-105, 39.9, 0.1),
              square(-104.96, 39.94, 0.02).toReversed(),
            ],
          ],
        },
      },
      {
        zip: '80002',
        geometry: {
          type: 'MultiPolygon',
          coordinates: [
            [square(-104.96, 39.94, 0.02)],
            [square(-104.8, 39.9, 0.1)],
          ],
        },
      },
      {
        zip: '82001',
        geometry: {
          type: 'MultiPolygon',
          coordinates: [[square(-104.9, 40.95, 0.1)]],
        },
      },
    ],
  },
];

const NEXT_YEAR = 2031;
const DENVER: Place = { lon: -104.98, lat: 39.98 };

export async function using(
  target: TestTarget,
  work: (connector: Connector) => Promise<void>,
  destination?: Destination,
): Promise<void> {
  const connector = await target.connect(destination);
  try {
    await work(connector);
  } finally {
    await connector.close();
  }
}

async function write(
  connector: Connector,
  dataset: Dataset,
  batches: readonly Batch[],
): ReturnType<Connector['begin']> {
  const load = await connector.begin(dataset);
  for (const batch of batches) {
    await load.write(batch);
  }
  return load;
}

async function loadFirst(connector: Connector): Promise<void> {
  await connector.prepare(ALL.parts);
  const load = await write(connector, ALL, FIRST);
  await load.commit();
}

// The first data is live, and nothing else.
async function checkFirst(queries: Queries): Promise<void> {
  assert.deepEqual(await queries.zip('80001'), DENVER);
  assert.equal(await queries.zip('99999'), undefined);
  assert.deepEqual(await queries.tags('80001'), ['standard']);
  assert.deepEqual(await queries.tags('80002'), ['military', 'dpo']);
  assert.deepEqual(await queries.tags('82001'), []);
  assert.equal(await queries.tags('99999'), undefined);
  assert.deepEqual(
    [...(await queries.inState('CO'))].toSorted((one, other) =>
      one.localeCompare(other),
    ),
    ['80001', '80002', '82001'],
  );
  assert.deepEqual(await queries.inState('WY'), ['82001']);
  assert.deepEqual(await queries.near(DENVER, 50), ['80001', '80002']);
  assert.deepEqual(await queries.at({ lon: -104.99, lat: 39.91 }), ['80001']);
  assert.deepEqual(await queries.at({ lon: -104.95, lat: 39.95 }), ['80002']);
  assert.deepEqual(await queries.at({ lon: -104.75, lat: 39.95 }), ['80002']);
  assert.deepEqual(await queries.at({ lon: -100, lat: 39.95 }), []);
}

const nextPoints = (count: number): readonly PointRecord[] =>
  Array.from({ length: count }, (_, index) =>
    point(String(10_000 + index), -80 + index / count, 35),
  );

// Many ZIPs at one place. Two crowds have no ZIP in common.
const CROWD: Place = { lon: -90, lat: 35 };
const crowd = (digit: string): readonly PointRecord[] =>
  Array.from({ length: 200 }, (_, index) =>
    point(`${digit}${String(1000 + index)}`, CROWD.lon, CROWD.lat),
  );

const pointsOnly: Dataset = { year: NEXT_YEAR, parts: ['points'] };

async function loadPoints(
  connector: Connector,
  records: readonly PointRecord[],
): Promise<void> {
  const load = await write(connector, pointsOnly, [
    { part: 'points', records },
  ]);
  await load.commit();
}

const inOrder = (zips: readonly string[]): string =>
  zips.toSorted((one, other) => one.localeCompare(other)).join(' ');

// Reads again and again, from before the work starts until it has ended.
async function readDuring(
  work: () => Promise<void>,
  read: () => Promise<void>,
): Promise<void> {
  const state = { isOver: false };
  const reading = (async () => {
    do {
      await read();
      // Lets the work go on when a read never waits, as in a database in memory.
      await setImmediate();
    } while (!state.isOver);
  })();
  try {
    await work();
  } finally {
    state.isOver = true;
    await reading;
  }
}

const OTHER: Destination = { tables: OTHER_TABLES };

export const hasCode =
  (code: string) =>
  (error: Readonly<Error>): boolean =>
    'code' in error && error.code === code;

type Test = (target: TestTarget) => Promise<void>;

const tests: Readonly<Record<string, Test>> = {
  'plan says what prepare will do, and changes nothing': async target => {
    await using(target, async connector => {
      const steps = await connector.plan(ALL.parts);
      assert.ok(steps.length > 0);
      assert.deepEqual(await connector.plan(ALL.parts), steps);
      await connector.prepare(ALL.parts);
      assert.deepEqual(await connector.plan(ALL.parts), []);
    });
  },

  'a load answers the questions': async target => {
    await using(target, loadFirst);
    await checkFirst(target.queries);
    await using(target, async connector => {
      assert.deepEqual(await connector.live(), {
        points: FIRST_YEAR,
        states: FIRST_YEAR,
        counties: FIRST_YEAR,
        boundaries: FIRST_YEAR,
      });
    });
  },

  'the same load again changes nothing': async target => {
    await using(target, loadFirst);
    await using(target, loadFirst);
    await checkFirst(target.queries);
  },

  'a load replaces the parts it names, and leaves the others': async target => {
    await using(target, async connector => {
      await loadFirst(connector);
      const records = nextPoints(2);
      const load = await write(connector, pointsOnly, [
        { part: 'points', records },
      ]);
      await load.commit();
      assert.deepEqual(await connector.live(), {
        points: NEXT_YEAR,
        states: FIRST_YEAR,
        counties: FIRST_YEAR,
        boundaries: FIRST_YEAR,
      });
    });
    const { queries } = target;
    assert.equal(await queries.zip('80001'), undefined);
    assert.deepEqual(await queries.zip('10000'), { lon: -80, lat: 35 });
    assert.deepEqual(await queries.inState('WY'), ['82001']);
  },

  'a ZIP that is in the old and the new data gets its new values':
    async target => {
      const place: Place = { lon: -104.9, lat: 39.9 };
      await using(target, async connector => {
        await loadFirst(connector);
        const load = await write(connector, pointsOnly, [
          { part: 'points', records: [point('80001', place.lon, place.lat)] },
        ]);
        await load.commit();
      });
      assert.deepEqual(await target.queries.zip('80001'), place);
      assert.deepEqual(await target.queries.near(place, 50), ['80001']);
    },

  'a reader sees the old data or the new data, never a mix': async target => {
    const sets = [crowd('1'), crowd('2')];
    const seen = new Set<string>();
    await using(target, async connector => {
      await connector.prepare(['points']);
      await loadPoints(connector, crowd('1'));
      await readDuring(
        async () => {
          for (const records of [...sets, ...sets].toReversed()) {
            await loadPoints(connector, records);
          }
        },
        async () => {
          seen.add(inOrder(await target.queries.near(CROWD, 1)));
        },
      );
    });
    const whole = sets.map(records => inOrder(records.map(({ zip }) => zip)));
    assert.deepEqual(
      [...seen].filter(zips => !whole.includes(zips)),
      [],
    );
  },

  'nobody sees a load before its commit': async target => {
    await using(target, async connector => {
      await loadFirst(connector);
      const load = await write(connector, pointsOnly, [
        { part: 'points', records: nextPoints(2) },
      ]);
      await checkFirst(target.queries);
      await load.rollback();
    });
    await checkFirst(target.queries);
  },

  'a load that is cut off changes nothing, and the next one works':
    async target => {
      await using(target, async connector => {
        await loadFirst(connector);
        await write(connector, pointsOnly, [
          { part: 'points', records: nextPoints(2) },
        ]);
      });
      await checkFirst(target.queries);
      await using(target, async connector => {
        const load = await write(connector, pointsOnly, [
          { part: 'points', records: nextPoints(2) },
        ]);
        await load.commit();
      });
      assert.deepEqual(await target.queries.zip('10001'), {
        lon: -79.5,
        lat: 35,
      });
    },

  'a second load is refused while one is running': async target => {
    await using(target, async connector => {
      await connector.prepare(ALL.parts);
      const load = await write(connector, ALL, FIRST);
      await using(target, async other => {
        await assert.rejects(other.begin(ALL), hasCode('busy'));
      });
      await load.commit();
      const next = await connector.begin(ALL);
      await next.rollback();
    });
    await checkFirst(target.queries);
  },

  'a load takes several batches of a thousand records': async target => {
    const records = nextPoints(3000);
    await using(target, async connector => {
      await connector.prepare(['points']);
      const load = await write(
        connector,
        pointsOnly,
        [0, 1000, 2000].map(start => ({
          part: 'points',
          records: records.slice(start, start + 1000),
        })),
      );
      await load.commit();
    });
    const found = await target.queries.near({ lon: -79.5, lat: 35 }, 1000);
    assert.equal(found.length, records.length);
  },

  'a part can be added later': async target => {
    await using(target, async connector => {
      await connector.prepare(['points']);
      assert.ok((await connector.plan(ALL.parts)).length > 0);
      await loadFirst(connector);
    });
    await checkFirst(target.queries);
  },

  'a load without the structure is refused': async target => {
    await using(target, async connector => {
      await assert.rejects(connector.begin(ALL), hasCode('not_prepared'));
    });
  },

  'a structure of a newer version is refused and left alone': async target => {
    await using(target, loadFirst);
    await target.markNewer();
    await using(target, async connector => {
      const refused = hasCode('newer_layout');
      await assert.rejects(connector.plan(ALL.parts), refused);
      await assert.rejects(connector.prepare(ALL.parts), refused);
      await assert.rejects(connector.begin(ALL), refused);
    });
    await checkFirst(target.queries);
  },

  'a load goes into the tables that a person names': async target => {
    await using(
      target,
      async connector => {
        await loadFirst(connector);
        assert.deepEqual(await connector.plan(ALL.parts), []);
        for (const [part, name] of Object.entries(OTHER_TABLES)) {
          assert.ok(
            Object.entries(connector.tables).some(
              ([key, shown]) => key === part && shown.endsWith(name),
            ),
          );
        }
      },
      OTHER,
    );
    await checkFirst(target.queriesOf(OTHER_TABLES));
  },

  'two destinations leave each other alone': async target => {
    const records = nextPoints(2);
    const loadNext = async (connector: Connector): Promise<void> => {
      const load = await write(connector, pointsOnly, [
        { part: 'points', records },
      ]);
      await load.commit();
    };
    const other = target.queriesOf(OTHER_TABLES);
    await using(target, loadFirst, OTHER);
    await using(target, async connector => {
      assert.deepEqual(await connector.live(), {});
      await loadFirst(connector);
      await loadNext(connector);
    });
    await checkFirst(other);
    await using(target, loadFirst);
    await using(target, loadNext, OTHER);
    await checkFirst(target.queries);
    assert.deepEqual(await other.zip('10000'), { lon: -80, lat: 35 });
  },

  'a table is not taken for another part': async target => {
    await using(target, loadFirst, OTHER);
    await using(
      target,
      async connector => {
        await assert.rejects(
          connector.prepare(['states']),
          hasCode('name_taken'),
        );
      },
      { tables: { states: OTHER_TABLES.points } },
    );
    await checkFirst(target.queriesOf(OTHER_TABLES));
  },
};

/** The parts that the tests load. A connector that cannot hold one of them cannot pass. */
export const TESTED_PARTS: readonly Part[] = ALL.parts;

/** The tests, each on an empty database. They use one database, so run them one by one. */
export function connectorTests(target: TestTarget): readonly ConnectorTest[] {
  return Object.entries(tests).map(([name, test]) => ({
    name,
    run: async (): Promise<void> => {
      await target.reset();
      await test(target);
    },
  }));
}
