import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import {
  databasePackages,
  strays,
} from '../../.github/scripts/same-line-rules.mts';

it('names each one that is on another line, ahead or behind', () => {
  const found = strays([
    { name: 'zipcodekit', version: '0.4.1' },
    { name: 'same', version: '0.4.9' },
    { name: 'behind', version: '0.3.4' },
    { name: 'ahead', version: '1.4.0' },
  ]);
  expect(found.map(text => text.split(' ')[0])).toEqual(['behind', 'ahead']);
});

it('finds every database package on the page about the databases', () => {
  const page = readFileSync('site/pages/databases/page.md', 'utf8');
  expect(new Set(databasePackages(page))).toEqual(
    new Set([
      '@zipcodekit/elasticsearch',
      '@zipcodekit/mariadb',
      '@zipcodekit/mongodb',
      '@zipcodekit/mysql',
      '@zipcodekit/opensearch',
      '@zipcodekit/postgres',
    ]),
  );
});

it('refuses a page that names no database package', () => {
  expect(() => databasePackages('Zipcode Kit')).toThrow('names no');
});
