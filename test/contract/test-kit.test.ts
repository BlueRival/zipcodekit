// The test kit, against the mock connector: a connector that follows the interface passes, and
// one that breaks a promise of the interface fails the test of that promise.

import assert from 'node:assert/strict';
import { setTimeout } from 'node:timers/promises';
import { describe, it } from 'vitest';
import type { Batch, Connector } from '../../src/index.ts';
import {
  connectorTests,
  type DatabaseTarget,
  databaseTests,
  type TestTarget,
} from '../../src/test-kit.ts';
import { mockTarget } from '../mock/connector.ts';

describe('the mock connector', () => {
  for (const { name, run } of databaseTests(mockTarget())) {
    it(name, run);
  }
});

// The names of the tests that fail for a connector with one fault.
async function failures(
  change: (connector: Connector) => Partial<Connector>,
): Promise<readonly string[]> {
  const sound = mockTarget();
  const target: TestTarget = {
    ...sound,
    async connect(destination) {
      const connector = await sound.connect(destination);
      return { ...connector, ...change(connector) };
    },
  };
  const failed: string[] = [];
  for (const { name, run } of connectorTests(target)) {
    await run().catch(() => failed.push(name));
  }
  return failed;
}

describe('a connector with a fault', () => {
  it('fails when it does not look at the destination', async () => {
    const sound = mockTarget();
    const failed: string[] = [];
    for (const { name, run } of connectorTests({
      ...sound,
      connect: async () => await sound.connect(),
    })) {
      await run().catch(() => failed.push(name));
    }
    assert.deepEqual(failed, [
      'a load goes into the tables that a person names',
      'two destinations leave each other alone',
      'a table is not taken for another part',
    ]);
  });

  it('fails when a load is live before its commit', async () => {
    const failed = await failures(connector => ({
      async begin(dataset) {
        const load = await connector.begin(dataset);
        return {
          ...load,
          async write(batch) {
            await load.write(batch);
            await load.commit();
          },
        };
      },
    }));
    assert.deepEqual(failed, [
      'nobody sees a load before its commit',
      'a load that is cut off changes nothing, and the next one works',
      'a second load is refused while one is running',
    ]);
  });

  it('fails when it switches to the new data in two halves', async () => {
    const failed = await failures(connector => ({
      async begin(dataset) {
        const half = await connector.begin(dataset);
        const batches: Batch[] = [];
        return {
          ...half,
          async write(batch) {
            batches.push(batch);
            if (batch.part === 'points') {
              const records = batch.records.slice(batch.records.length / 2);
              await half.write({ part: 'points', records });
            }
          },
          async commit() {
            await half.commit();
            await setTimeout(1);
            const all = await connector.begin(dataset);
            for (const batch of batches) {
              await all.write(batch);
            }
            await all.commit();
          },
        };
      },
    }));
    assert.deepEqual(failed, [
      'a reader sees the old data or the new data, never a mix',
    ]);
  });

  it('fails when plan already makes the structure', async () => {
    const failed = await failures(connector => ({
      async plan(parts) {
        const steps = await connector.plan(parts);
        await connector.prepare(parts);
        return steps;
      },
    }));
    assert.ok(
      failed.includes('plan says what prepare will do, and changes nothing'),
    );
  });
});

// The names of the tests that fail for a database with one fault.
async function databaseFailures(
  change: (sound: DatabaseTarget) => Partial<DatabaseTarget>,
): Promise<readonly string[]> {
  const sound = mockTarget();
  const failed: string[] = [];
  for (const { name, run } of databaseTests({ ...sound, ...change(sound) })) {
    await run().catch(() => failed.push(name));
  }
  return failed;
}

const nothing = async (): Promise<void> => {
  await Promise.resolve();
};

describe('a connector to a real database with a fault', () => {
  it('fails when a value comes back changed', async () => {
    const failed = await databaseFailures(sound => ({
      records: async part =>
        (await sound.records(part)).map(record =>
          'name' in record && typeof record.name === 'string'
            ? { ...record, name: record.name.normalize('NFKD').slice(0, 20) }
            : record,
        ),
    }));
    assert.deepEqual(failed, [
      'names with any character come back as they were',
    ]);
  });

  it('fails when a record is lost', async () => {
    const failed = await databaseFailures(sound => ({
      records: async part => (await sound.records(part)).slice(1),
    }));
    assert.ok(
      failed.includes('points anywhere on the earth come back as they were'),
    );
    assert.ok(failed.includes('the same counties twice are there once'));
  });

  it('fails when a table of another program is gone', async () => {
    const failed = await databaseFailures(() => ({
      addForeignPoints: async () =>
        await Promise.resolve(async () => await Promise.resolve(false)),
    }));
    assert.deepEqual(failed, [
      'a table of another program with the same name is not touched',
    ]);
  });

  it('fails when the plan does not make the structure', async () => {
    const failed = await databaseFailures(() => ({ runPlan: nothing }));
    assert.deepEqual(failed, ['a person can run the plan by hand']);
  });

  it('fails when a destination or a login is not refused', async () => {
    const failed = await databaseFailures(sound => ({
      connect: async destination =>
        await sound.connect(
          destination?.database === 'nowhere' ? undefined : destination,
        ),
      connectTo: async () => await sound.connect(),
    }));
    assert.deepEqual(failed, [
      'a destination that the database cannot have is refused',
      'no server answers: the error says so, without the password',
      'a wrong password is refused',
      'a load uses the database of the address',
    ]);
  });

  it('fails when a load outlives its connection or its lock', async () => {
    const failed = await databaseFailures(sound => ({
      cutLoad: nothing,
      lock:
        sound.lock === undefined
          ? undefined
          : { ...sound.lock, expire: nothing },
    }));
    assert.deepEqual(failed, [
      'a load that loses its connection fails, and leaves the live data alone',
      'the lock of a load that was killed runs out',
      'a load that lost its lock stops before its data goes live',
    ]);
  });
});

describe('a database that lacks something', () => {
  it('has no test for it', () => {
    const sound = mockTarget();
    const names = databaseTests({
      ...sound,
      elsewhere: { ...sound.elsewhere, url: () => undefined },
      addView: undefined,
      addReference: undefined,
      cutLoad: undefined,
      lock: undefined,
      badBoundary: undefined,
    }).map(({ name }) => name);
    const all = databaseTests(sound).map(({ name }) => name);
    assert.deepEqual(
      all.filter(name => !names.includes(name)),
      [
        'a load uses the database of the address',
        'a view of a person shows the new data after a load',
        'a ZIP that a table of a person points at can be loaded again',
        'a load that would remove a ZIP that a table of a person points at is refused',
        'a load that loses its connection fails, and leaves the live data alone',
        'the lock of a load that was killed runs out',
        'a load that lost its lock stops before its data goes live',
        'a load renews its lock while it runs',
        'a load goes on when one renewal of its lock fails',
        'a boundary that the database refuses stops the load',
      ],
    );
  });
});
