// Reports how long a release took from the merge of its pull request to its version on npm,
// against the limit in .github/metrics.json, and writes it into the summary of the run.
// MERGED is the time of the merge commit and PUBLISHED the time npm gives for the version.

import { appendFileSync, readFileSync } from 'node:fs';
import { z } from 'zod';
import { METRICS_FILE, metricsFileSchema } from './metrics-rules.mts';
import { parseWith } from './parse.mts';
import { ratchetReport } from './ratchet.mts';

const MAX_TEXT = 1000;

const environmentSchema = z.object({
  MERGED: z.iso.datetime(),
  PUBLISHED: z.iso.datetime(),
  GITHUB_STEP_SUMMARY: z.string().max(MAX_TEXT).optional(),
});

try {
  const input = parseWith(
    environmentSchema,
    // Only these variables, read by name: the rest of the environment may hold secrets.
    {
      MERGED: process.env['MERGED'],
      PUBLISHED: process.env['PUBLISHED'],
      GITHUB_STEP_SUMMARY: process.env['GITHUB_STEP_SUMMARY'],
    },
    'MERGED or PUBLISHED is not valid',
  );
  const { releaseMinutes } = parseWith(
    metricsFileSchema,
    JSON.parse(readFileSync(METRICS_FILE, 'utf8')),
    `${METRICS_FILE} is not valid`,
  );
  const seconds =
    (Date.parse(input.PUBLISHED) - Date.parse(input.MERGED)) / 1000;
  const report = ratchetReport('The release, from the merge to npm,', seconds, {
    minutes: releaseMinutes,
    file: METRICS_FILE,
  });
  console.log(`::${report.level}::${report.text}`);
  if (input.GITHUB_STEP_SUMMARY !== undefined) {
    appendFileSync(
      input.GITHUB_STEP_SUMMARY,
      ['### Release time', '', report.text, ''].join('\n'),
    );
  }
} catch (caught) {
  if (!(caught instanceof Error)) {
    throw caught;
  }
  console.error(caught.message);
  process.exitCode = 1;
}
