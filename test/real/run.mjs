// A real run of the installed package, with a small connector that is installed next to it.
// Any difference ends the run with an error.
//
//   node .real/run.mjs   (test/real/install-package.sh puts it there)

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PARTS } from 'zipcodekit';
import { connectorTests } from 'zipcodekit/test-kit';

const here = import.meta.dirname;

// Runs the zipcodekit that is installed in a folder, from another folder.
function run(args, folder = here, cwd = here) {
  const command = join(folder, 'node_modules', 'zipcodekit', 'dist', 'main.js');
  const ran = spawnSync(process.execPath, [command, ...args], {
    cwd,
    env: { PATH: process.env.PATH, ZIPCODEKIT_URL: 'mock://host' },
    encoding: 'utf8',
  });
  return { status: ran.status, out: ran.stdout, error: ran.stderr };
}

assert.equal(PARTS.length, 4);
assert.ok(connectorTests({}).length > 0);

const connector = join(here, 'node_modules', '@zipcodekit', 'mock');
mkdirSync(connector, { recursive: true });
writeFileSync(
  join(connector, 'package.json'),
  '{ "type": "module", "exports": { "./connector": "./index.js" } }',
);
writeFileSync(
  join(connector, 'index.js'),
  `console.error('the connector is loaded');
export const connect = async (url, { schema, tables }) => ({
  parts: ['points'],
  tables: {
    points: 'points',
    states: 'states',
    counties: 'counties',
    boundaries: 'boundaries',
    ...tables,
  },
  plan: async parts => parts.map(part => 'make ' + part + ' in ' + schema),
  close: async () => {},
});`,
);

const help = run(['--help']);
assert.match(help.out, /zipcodekit load --to/u);
assert.deepEqual([help.status, help.error], [0, '']);
console.log('--help loads no connector');

const asked = ['--to', 'mock', '--include', 'points', '--schema', 'geo'];
const plan = run(['plan', ...asked]);
assert.deepEqual([plan.status, plan.out], [0, 'make points in geo\n']);
console.log('plan uses the connector that is installed next to it');

const missing = run(['load', '--to', 'postgres']);
assert.equal(missing.status, 1);
assert.match(missing.error, /npm install @zipcodekit\/postgres@\d+\.\d+$/mu);
console.log('a missing connector gives the install command of a project');

// The same package where npm puts a global one, and one of npx.
const root = mkdtempSync(join(tmpdir(), 'zipcodekit-'));
try {
  for (const [folder, wanted] of [
    ['lib', /npm install --global @zipcodekit\/postgres@/u],
    [
      '_npx/1a2b',
      /npx --package zipcodekit@\S+ --package @zipcodekit\/postgres@/u,
    ],
  ]) {
    const installed = join(root, folder);
    cpSync(
      join(here, 'node_modules', 'zipcodekit'),
      join(installed, 'node_modules', 'zipcodekit'),
      { recursive: true },
    );
    const ran = run(['load', '--to', 'postgres'], installed, root);
    assert.equal(ran.status, 1);
    assert.match(ran.error, wanted);
  }
} finally {
  rmSync(root, { recursive: true });
}
console.log(
  'a missing connector gives the install commands of npm --global and npx',
);
