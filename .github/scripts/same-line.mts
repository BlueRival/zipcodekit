// Fails when a package of Zipcode Kit was left behind on an older minor version. The shared
// workflow runs it every Monday, from `nightly` in .github/pipeline.json, and opens an issue when
// it fails.
//
//   node .github/scripts/same-line.mts

import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { z } from 'zod';
import { type Released, strays } from './same-line-rules.mts';

const CLIENT =
  'https://raw.githubusercontent.com/BlueRival/zipcodekit-client/main/package.json';

const versionSchema = z.object({ version: z.string() });
const projectSchema = z.object({
  packages: z.array(z.object({ package: z.string() })).min(1),
});

async function released(name: string, address: string): Promise<Released> {
  const answer = await fetch(address);
  if (!answer.ok) {
    throw new Error(`${address} answers ${String(answer.status)}.`);
  }
  return { name, ...versionSchema.parse(await answer.json()) };
}

const onNpm = async (name: string): Promise<Released> =>
  await released(name, `https://registry.npmjs.org/${name}/latest`);

const { packages } = projectSchema.parse(
  parse(readFileSync('site/project.yaml', 'utf8')),
);
const found = strays(
  await Promise.all([
    onNpm('zipcodekit'),
    released('zipcodekit-client', CLIENT),
    ...packages.map(async entry => await onNpm(entry.package)),
  ]),
);
if (found.length > 0) {
  console.error(found.join('\n'));
  process.exitCode = 1;
}
