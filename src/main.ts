#!/usr/bin/env node
// The program behind the command zipcodekit. Everything it takes from outside is here.

import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { runCommand } from './command.ts';
import { DATA_RELEASE } from './data-release.ts';
import { findConnector } from './find-connector.ts';
import { messageOf, parseWith } from './parse.ts';
import { POSTAL_SERVICE_PAGE } from './postal-service.ts';

const INTERRUPTED = 130;

const home = dirname(dirname(fileURLToPath(import.meta.url)));
const { version } = parseWith(
  z.object({ version: z.string() }),
  JSON.parse(readFileSync(join(home, 'package.json'), 'utf8')),
  'package.json of zipcodekit is damaged',
);

const folder = mkdtempSync(join(tmpdir(), 'zipcodekit-main-'));
process.on('exit', () => {
  rmSync(folder, { recursive: true, force: true });
});
// A load that is cut off leaves the live data as it was. See the interface of a connector.
process.on('SIGINT', () => {
  process.exit(INTERRUPTED);
});

try {
  await runCommand({
    args: process.argv.slice(2),
    env: process.env,
    version,
    find: async name =>
      await findConnector(name, { home, current: process.cwd(), version }),
    release: DATA_RELEASE,
    postalServicePage: POSTAL_SERVICE_PAGE,
    folder,
    print: console.log,
  });
} catch (caught) {
  console.error(messageOf(caught));
  process.exitCode = 1;
}
