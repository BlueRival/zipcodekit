// Finding the package of a connector, in folders laid out as npm lays them out.

import assert from 'node:assert/strict';
import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'vitest';
import {
  findConnector,
  installCommand,
  type Places,
} from '../../src/find-connector.ts';

let root = '';

beforeEach(() => {
  root = realpathSync(mkdtempSync(join(tmpdir(), 'zipcodekit-')));
});

afterEach(() => {
  rmSync(root, { recursive: true });
});

const places = (home: string, current = root): Places => ({
  home,
  current,
  version: '1.4.2',
});

function install(folder: string, code: string, entry = './connector'): void {
  const target = join(folder, 'node_modules', '@zipcodekit', 'mock');
  mkdirSync(target, { recursive: true });
  writeFileSync(
    join(target, 'package.json'),
    `{ "name": "@zipcodekit/mock", "type": "module", "exports": { "${entry}": "./index.js" } }`,
  );
  writeFileSync(join(target, 'index.js'), code);
}

const TABLES =
  "{ points: schema + '.a', states: 'b', counties: 'c', boundaries: 'd' }";

// The code of a connector that has these names.
const connector = (tables: string): string =>
  `export const connect = async (url, { schema }) => ({
    tables: ${tables},
    close: async () => { process.env.ZIPCODEKIT_MOCK = 'closed'; },
  });`;

describe('findConnector', () => {
  it('loads a connector that is installed next to zipcodekit', async () => {
    install(root, connector(TABLES));
    const connect = await findConnector(
      'mock',
      places(join(root, 'node_modules', 'zipcodekit'), '/'),
    );
    const { tables } = await connect('mock://host', { schema: 'geo' });
    assert.equal(tables.points, 'geo.a');
  });

  it('loads a connector of the current folder for a global zipcodekit', async () => {
    install(root, connector(TABLES));
    const connect = await findConnector('mock', places('/lib/zipcodekit'));
    await connect('mock://host', {});
  });

  it('refuses a connector that would ignore the chosen place, and closes it', async () => {
    install(root, connector('undefined'));
    const connect = await findConnector('mock', places('/lib/zipcodekit'));
    await assert.rejects(
      connect('mock://host', { schema: 'geo' }),
      /mock is too old[^]*@zipcodekit\/mock@1\.4$/u,
    );
    assert.equal(process.env['ZIPCODEKIT_MOCK'], 'closed');
    delete process.env['ZIPCODEKIT_MOCK'];
  });

  it('gives the install command for a missing connector', async () => {
    await assert.rejects(
      findConnector('mock', places('/lib/node_modules/zipcodekit')),
      /mock is not installed[^]*npm install --global @zipcodekit\/mock@1\.4$/u,
    );
  });

  it('reports the error of a connector that does not load', async () => {
    install(root, "throw new Error('no driver');");
    await assert.rejects(
      findConnector('mock', places('/lib/zipcodekit')),
      /mock is installed, but it does not load: no driver/u,
    );
  });

  it('refuses a connector from before it had an entry of its own', async () => {
    install(root, connector(TABLES), '.');
    await assert.rejects(
      findConnector('mock', places('/lib/zipcodekit')),
      /mock is too old[^]*npm install --global @zipcodekit\/mock@1\.4$/u,
    );
  });

  it('reports a package whose package.json cannot be read', async () => {
    install(root, '');
    writeFileSync(
      join(root, 'node_modules', '@zipcodekit', 'mock', 'package.json'),
      '{',
    );
    await assert.rejects(
      findConnector('mock', places('/lib/zipcodekit')),
      /package\.json/u,
    );
  });

  it('refuses a package that is not a connector', async () => {
    install(root, "export const connect = 'text';");
    await assert.rejects(
      findConnector('mock', places('/lib/zipcodekit')),
      /It is not a connector/u,
    );
  });
});

const command = (home: string, current: string): string =>
  installCommand('mock', places(home, current));

describe('installCommand', () => {
  it('installs into the project that has zipcodekit', () => {
    assert.equal(
      command('/work/app/node_modules/zipcodekit', '/work/app/src'),
      'npm install @zipcodekit/mock@1.4',
    );
  });

  it('installs globally for a global zipcodekit', () => {
    assert.equal(
      command('/usr/lib/node_modules/zipcodekit', '/work/app'),
      'npm install --global @zipcodekit/mock@1.4',
    );
  });

  it('names both packages for npx', () => {
    assert.equal(
      command('/home/me/.npm/_npx/1a2b/node_modules/zipcodekit', '/work/app'),
      'npx --package zipcodekit@1.4 --package @zipcodekit/mock@1.4 zipcodekit',
    );
  });
});
