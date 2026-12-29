// The tests of what a connector does with a real database: the tables of other programs, the
// destination, the login, a load that breaks off, and values of every kind. Every connector passes
// connectorTests; one for a real database passes these too, and tests only what no other
// database has.

import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';
import { mock } from 'node:test';
import {
  type ConnectorTest,
  connectorTests,
  hasCode,
  type TestTarget,
  using,
} from './connector-tests.ts';
import type { Connector, Destination, Load } from './connector.ts';
import {
  randomFrom,
  randomPoints,
  randomStates,
  SEEDS,
} from './random-records.ts';
import type { Batch, CountyRecord, Part } from './records.ts';

/** A part whose records the tests read back. */
export type ReadPart = Exclude<Part, 'boundaries'>;

/** A second place for the data. */
export interface Elsewhere {
  /** Another database, where there are several, and a table of points whose name needs quotes. */
  readonly destination: Destination;
  /** The address of that database, or undefined when an address names none. */
  url(): string | undefined;
  /** Makes the place, empty. */
  make(): Promise<void>;
  /** Removes it. */
  remove(): Promise<void>;
  /** The ZIPs in its table of points, read without the connector. */
  zips(): Promise<readonly string[]>;
}

/** A lock that runs out when the load that holds it is killed. */
export interface RunningOut {
  /** How often a load renews it, in milliseconds. */
  readonly renewedEvery: number;
  /** Makes its time run out now. */
  readonly expire: () => Promise<void>;
  /** Makes the next renewal fail. The answer says whether it was tried. */
  failNextRenewal(): () => boolean;
}

/**
 * What the tests need to know of a database. A database that has no such thing says so with
 * undefined, and the tests of it are left out.
 */
export interface DatabaseTarget extends TestTarget {
  /** A new connection to this address. */
  connectTo(url: string): Promise<Connector>;
  /** An address where no server answers, with the password "secret". */
  readonly nowhere: string;
  /** The address of the test database, with a wrong password. */
  wrongPassword(): string;
  /** The live records of a part, with the names and types that a connector is given. */
  records(part: ReadPart): Promise<readonly object[]>;
  /** Runs the steps of a plan as a person would, without the connector. */
  runPlan(steps: readonly string[]): Promise<void>;
  /**
   * Makes a table of another program, with the name that the connector gives to its points. The
   * answer says whether it is still there, unchanged.
   */
  addForeignPoints(): Promise<() => Promise<boolean>>;
  readonly elsewhere: Elsewhere;
  /** Destinations that the database cannot have, and the code of the refusal. */
  readonly refusedDestinations: readonly {
    readonly destination: Destination;
    readonly code: string;
  }[];
  /** Makes a view of the points. The answer reads its ZIPs. */
  readonly addView:
    (() => Promise<() => Promise<readonly string[]>>) | undefined;
  /** Makes a table with a foreign key to the points, and a row that points at this ZIP. */
  readonly addReference: ((zip: string) => Promise<void>) | undefined;
  /** Ends the connection of the load that is running, where a load cannot outlive it. */
  readonly cutLoad: (() => Promise<void>) | undefined;
  readonly lock: RunningOut | undefined;
  /** What the error says for the boundary of ZIP 00001, where the database refuses a bad one. */
  readonly badBoundary: string | undefined;
}

type DatabaseTest = (target: DatabaseTarget) => Promise<void>;

const LOADS = 20;
const YEAR = 2030;
const NEXT_YEAR = 2031;
const areas = { landM2: 1, waterM2: 0 };

const points = (...zips: readonly string[]): Batch => ({
  part: 'points',
  records: zips.map(zip => ({ zip, lon: 0, lat: 0, ...areas, tags: [] })),
});

async function loadWith(
  connector: Connector,
  batch: Batch,
  year = YEAR,
): Promise<void> {
  const { part } = batch;
  await connector.prepare([part]);
  const load = await connector.begin({ year, parts: [part] });
  await load.write(batch);
  try {
    await load.commit();
  } catch (error) {
    await load.rollback();
    throw error;
  }
}

async function loadBatch(
  target: DatabaseTarget,
  batch: Batch,
  year = YEAR,
): Promise<void> {
  await using(target, async connector => {
    await loadWith(connector, batch, year);
  });
}

const zipOf = (record: object): string =>
  'zip' in record && typeof record.zip === 'string' ? record.zip : '';

const zipsOf = async (target: DatabaseTarget): Promise<readonly string[]> =>
  (await target.records('points'))
    .map(zipOf)
    .toSorted((one, other) => one.localeCompare(other));

const byZip = (records: readonly object[]): readonly object[] =>
  records.toSorted((one, other) => zipOf(one).localeCompare(zipOf(other)));

// Loads random records again and again. Each load replaces the one before it. The seed is in the
// message of a failure, and gives the same records again.
async function comesBack(
  target: DatabaseTarget,
  part: 'points' | 'states',
): Promise<void> {
  const seed = randomInt(SEEDS - 1);
  const random = randomFrom(seed);
  await using(target, async connector => {
    for (let count = 0; count < LOADS; count += 1) {
      const batch: Batch =
        part === 'points'
          ? { part, records: randomPoints(random) }
          : { part, records: randomStates(random) };
      await loadWith(connector, batch);
      try {
        assert.deepEqual(
          byZip(await target.records(part)),
          byZip(batch.records),
        );
      } catch (error) {
        throw new Error(`With the seed ${String(seed)}`, { cause: error });
      }
    }
  });
}

const forEveryDatabase: Readonly<Record<string, DatabaseTest>> = {
  'points anywhere on the earth come back as they were': async target => {
    await comesBack(target, 'points');
  },

  'names with any character come back as they were': async target => {
    await comesBack(target, 'states');
  },

  'the same counties twice are there once': async target => {
    const records: readonly CountyRecord[] = ['08001', '08059'].map(county => ({
      zip: '00001',
      county,
      name: 'A',
      state: 'CO',
      ...areas,
    }));
    for (const year of [YEAR, NEXT_YEAR]) {
      await loadBatch(target, { part: 'counties', records }, year);
    }
    assert.equal((await target.records('counties')).length, records.length);
  },

  'a table of another program with the same name is not touched':
    async target => {
      const isThere = await target.addForeignPoints();
      await using(target, async connector => {
        await assert.rejects(
          connector.prepare(['points']),
          hasCode('name_taken'),
        );
      });
      assert.ok(await isThere());
    },

  'a person can run the plan by hand': async target => {
    const parts = ['points', 'states'] as const;
    await using(target, async connector => {
      await target.runPlan(await connector.plan(parts));
      assert.deepEqual(await connector.plan(parts), []);
      assert.deepEqual(await connector.live(), {});
      const load = await connector.begin({ year: YEAR, parts: ['points'] });
      await load.write(points('00001'));
      await load.commit();
    });
    assert.deepEqual(await zipsOf(target), ['00001']);
  },

  'a load goes to another destination, with names that need quotes':
    async target => {
      const { elsewhere } = target;
      await elsewhere.make();
      try {
        await using(
          target,
          async connector => {
            await loadWith(connector, points('00001'));
            assert.deepEqual(await connector.live(), { points: YEAR });
          },
          elsewhere.destination,
        );
        assert.deepEqual(await elsewhere.zips(), ['00001']);
        await using(target, async connector => {
          assert.deepEqual(await connector.live(), {});
          assert.notDeepEqual(await connector.plan(['points']), []);
        });
      } finally {
        await elsewhere.remove();
      }
    },

  'a destination that the database cannot have is refused': async target => {
    for (const { destination, code } of target.refusedDestinations) {
      await assert.rejects(target.connect(destination), hasCode(code));
    }
  },

  'no server answers: the error says so, without the password':
    async target => {
      await assert.rejects(
        target.connectTo(target.nowhere),
        (error: Readonly<Error>) =>
          hasCode('unreachable')(error) && !error.message.includes('secret'),
      );
    },

  'a wrong password is refused': async target => {
    await assert.rejects(
      target.connectTo(target.wrongPassword()),
      hasCode('denied'),
    );
  },
};

async function usesTheDatabaseOfTheAddress(
  target: DatabaseTarget,
): Promise<void> {
  const { elsewhere } = target;
  await elsewhere.make();
  try {
    const connector = await target.connectTo(elsewhere.url() ?? '');
    try {
      await connector.prepare(['points']);
    } finally {
      await connector.close();
    }
    await using(target, async inDefault => {
      assert.notDeepEqual(await inDefault.plan(['points']), []);
    });
  } finally {
    await elsewhere.remove();
  }
}

const viewTests = (
  addView: NonNullable<DatabaseTarget['addView']>,
): Readonly<Record<string, DatabaseTest>> => ({
  'a view of a person shows the new data after a load': async target => {
    await loadBatch(target, points('00001', '00002'));
    const zipsInView = await addView();
    await loadBatch(target, points('00001', '00003'));
    assert.deepEqual(await zipsInView(), ['00001', '00003']);
  },
});

const referenceTests = (
  addReference: NonNullable<DatabaseTarget['addReference']>,
): Readonly<Record<string, DatabaseTest>> => ({
  'a ZIP that a table of a person points at can be loaded again':
    async target => {
      await loadBatch(target, points('00001', '00002'));
      await addReference('00001');
      await loadBatch(target, points('00001', '00003'));
      assert.deepEqual(await zipsOf(target), ['00001', '00003']);
    },

  'a load that would remove a ZIP that a table of a person points at is refused':
    async target => {
      await loadBatch(target, points('00001'));
      await addReference('00001');
      await assert.rejects(
        loadBatch(target, points('00002')),
        hasCode('in_use'),
      );
      assert.deepEqual(await zipsOf(target), ['00001']);
    },
});

const cutTests = (
  cutLoad: NonNullable<DatabaseTarget['cutLoad']>,
): Readonly<Record<string, DatabaseTest>> => ({
  'a load that loses its connection fails, and leaves the live data alone':
    async target => {
      await loadBatch(target, points('00001'));
      const connector = await target.connect();
      const load = await connector.begin({
        year: NEXT_YEAR,
        parts: ['points'],
      });
      await load.write(points('00002'));
      await cutLoad();
      await assert.rejects(load.commit());
      assert.deepEqual(await zipsOf(target), ['00001']);
      await loadBatch(target, points('00003'));
      assert.deepEqual(await zipsOf(target), ['00003']);
    },
});

const dataset = { year: YEAR, parts: ['points'] } as const;

interface Renewal {
  /** What to do before the renewal. The answer runs right after it. */
  readonly before: () => Promise<() => void>;
  readonly after: (load: Load) => Promise<void>;
}

// Lets the time pass until the next renewal while a load runs.
async function throughOneRenewal(
  target: DatabaseTarget,
  lock: RunningOut,
  { before, after }: Renewal,
): Promise<void> {
  await loadBatch(target, points('00001'));
  mock.timers.enable({ apis: ['setInterval'] });
  try {
    await using(target, async connector => {
      const load = await connector.begin(dataset);
      const checkRenewal = await before();
      mock.timers.tick(lock.renewedEvery);
      checkRenewal();
      mock.timers.reset();
      await load.write(points('00002'));
      await after(load);
    });
  } finally {
    mock.timers.reset();
  }
}

const isBusy = async (target: DatabaseTarget): Promise<void> => {
  await using(target, async other => {
    await assert.rejects(other.begin(dataset), hasCode('busy'));
  });
};

const expiryTests = (
  lock: RunningOut,
): Readonly<Record<string, DatabaseTest>> => ({
  'the lock of a load that was killed runs out': async target => {
    await loadBatch(target, points('00001'));
    await using(target, async killed => {
      await killed.begin(dataset);
      await isBusy(target);
      await lock.expire();
      await loadBatch(target, points('00002'));
      assert.deepEqual(await zipsOf(target), ['00002']);
    });
  },

  'a load that lost its lock stops before its data goes live': async target => {
    await loadBatch(target, points('00001'));
    await using(target, async slow => {
      const load = await slow.begin(dataset);
      await lock.expire();
      await loadBatch(target, points('00002'));
      await assert.rejects(load.commit(), hasCode('busy'));
    });
    assert.deepEqual(await zipsOf(target), ['00002']);
  },
});

const renewalTests = (
  lock: RunningOut,
): Readonly<Record<string, DatabaseTest>> => ({
  'a load renews its lock while it runs': async target => {
    await throughOneRenewal(target, lock, {
      before: async () => {
        await lock.expire();
        return () => {};
      },
      after: async load => {
        await isBusy(target);
        await load.rollback();
      },
    });
  },

  'a load goes on when one renewal of its lock fails': async target => {
    await throughOneRenewal(target, lock, {
      before: async () => {
        const wasTried = lock.failNextRenewal();
        return await Promise.resolve(() => {
          assert.ok(wasTried());
        });
      },
      after: async load => {
        await load.commit();
      },
    });
    assert.deepEqual(await zipsOf(target), ['00002']);
  },
});

const line = [
  [0, 0],
  [1, 1],
  [0, 0],
] as const;
const lineBatch: Batch = {
  part: 'boundaries',
  records: [
    { zip: '00001', geometry: { type: 'MultiPolygon', coordinates: [[line]] } },
  ],
};

const boundaryTests = (
  message: string,
): Readonly<Record<string, DatabaseTest>> => ({
  'a boundary that the database refuses stops the load': async target => {
    await using(target, async connector => {
      await connector.prepare(['boundaries']);
      const load = await connector.begin({ year: YEAR, parts: ['boundaries'] });
      await assert.rejects(load.write(lineBatch), (error: Readonly<Error>) =>
        error.message.includes(message),
      );
      await load.rollback();
      assert.deepEqual(await connector.live(), {});
    });
  },
});

// The tests of what this database has.
function testsOf(
  target: DatabaseTarget,
): Readonly<Record<string, DatabaseTest>> {
  const { addView, addReference, cutLoad, lock, badBoundary } = target;
  return {
    ...forEveryDatabase,
    ...(target.elsewhere.url() === undefined
      ? {}
      : {
          'a load uses the database of the address':
            usesTheDatabaseOfTheAddress,
        }),
    ...(addView === undefined ? {} : viewTests(addView)),
    ...(addReference === undefined ? {} : referenceTests(addReference)),
    ...(cutLoad === undefined ? {} : cutTests(cutLoad)),
    ...(lock === undefined
      ? {}
      : { ...expiryTests(lock), ...renewalTests(lock) }),
    ...(badBoundary === undefined ? {} : boundaryTests(badBoundary)),
  };
}

/**
 * Every test for a connector to a real database: those of connectorTests, and those of what this
 * database has. They use one database, so run them one by one.
 */
export function databaseTests(
  target: DatabaseTarget,
): readonly ConnectorTest[] {
  return [
    ...connectorTests(target),
    ...Object.entries(testsOf(target)).map(([name, test]) => ({
      name,
      run: async (): Promise<void> => {
        await target.reset();
        await test(target);
      },
    })),
  ];
}
