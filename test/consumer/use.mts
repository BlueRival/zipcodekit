// A connector as its author writes it, on the built package. It is type checked, never run.

import {
  type Batch,
  type Connect,
  ConnectorError,
  type Load,
  PARTS,
  type Tag,
  TAGS,
} from 'zipcodekit';
import { connectorTests, type TestTarget } from 'zipcodekit/test-kit';

function count(batch: Batch): number {
  switch (batch.part) {
    case 'boundaries':
      return batch.records.flatMap(record => record.geometry.coordinates)
        .length;
    case 'points':
      return batch.records.filter(record => record.tags.includes('po-box'))
        .length;
    case 'states':
    case 'counties':
      return batch.records.length;
    default:
      return batch satisfies never;
  }
}

const load: Load = {
  async write(batch) {
    await Promise.resolve(count(batch));
  },
  commit: async () => {
    await Promise.resolve();
  },
  rollback: async () => {
    await Promise.resolve();
  },
};

export const connect: Connect = async (url, destination = {}) =>
  await Promise.resolve({
    parts: PARTS,
    tables: {
      points: 'points',
      states: 'states',
      counties: 'counties',
      boundaries: 'boundaries',
      ...destination.tables,
    },
    plan: async parts => await Promise.resolve(parts.map(part => part)),
    prepare: async () => {
      await Promise.reject(new ConnectorError('denied', url));
    },
    live: async () => await Promise.resolve({ points: 2026 }),
    begin: async () => await Promise.resolve(load),
    close: async () => {
      await Promise.resolve();
    },
  });

export const isTag = (text: string): boolean =>
  TAGS.some((tag: Tag) => tag === text);

export const names = (target: TestTarget): readonly string[] =>
  connectorTests(target).map(test => test.name);
