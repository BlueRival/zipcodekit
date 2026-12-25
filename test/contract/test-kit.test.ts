// The test kit, against the mock connector: a connector that follows the interface passes, and
// one that breaks a promise of the interface fails the test of that promise.

import assert from 'node:assert/strict';
import { describe, it } from 'vitest';
import type { Connector } from '../../src/index.ts';
import { connectorTests, type TestTarget } from '../../src/test-kit.ts';
import { mockTarget } from '../mock/connector.ts';

describe('the mock connector', () => {
  for (const { name, run } of connectorTests(mockTarget())) {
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
