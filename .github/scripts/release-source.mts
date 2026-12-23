// Fails unless a release tag is the merge commit of a pull request into main, or into
// main_v<major> for a tag of that major, that the branch still holds. Only such a commit is
// released. TAG is the tag, SHA its commit, PULLS the pull requests GitHub lists for the
// commit (repos/<repo>/commits/<sha>/pulls), each as {number, mergeCommit, base}, and
// STATUSES, for each branch such a pull request went into, how SHA relates to it, as
// GitHub's compare of branch...SHA reports it: {"main": "behind"}.

import { z } from 'zod';
import { parseWith } from './parse.mts';
import { releasedPullRequest } from './release-rules.mts';

const MAX_SHORT_LENGTH = 300;
const MAX_LIST_LENGTH = 10_000_000;

const environmentSchema = z.object({
  TAG: z.string().max(MAX_SHORT_LENGTH),
  SHA: z.string().regex(/^[0-9a-f]{40}$/u),
  PULLS: z.string().max(MAX_LIST_LENGTH),
  STATUSES: z.string().max(MAX_LIST_LENGTH),
});

const pullsSchema = z.array(
  z.object({
    number: z.int(),
    mergeCommit: z.string().max(MAX_SHORT_LENGTH).nullable(),
    base: z.string().max(MAX_SHORT_LENGTH),
  }),
);

const statusesSchema = z.record(
  z.string().max(MAX_SHORT_LENGTH),
  z.string().max(MAX_SHORT_LENGTH),
);

try {
  const input = parseWith(
    environmentSchema,
    // Only these variables, read by name: the rest of the environment may hold secrets.
    {
      TAG: process.env['TAG'],
      SHA: process.env['SHA'],
      PULLS: process.env['PULLS'],
      STATUSES: process.env['STATUSES'],
    },
    'TAG, SHA, PULLS or STATUSES is not valid',
  );
  const pulls = parseWith(
    pullsSchema,
    JSON.parse(input.PULLS),
    'PULLS is not a list of pull requests',
  );
  const statuses = parseWith(
    statusesSchema,
    JSON.parse(input.STATUSES),
    'STATUSES is not a map of branch to status',
  );
  const released = releasedPullRequest({
    tag: input.TAG,
    sha: input.SHA,
    pulls,
    statuses: new Map(Object.entries(statuses)),
  });
  if (released === undefined) {
    const major = input.TAG.slice(1).split('.')[0] ?? '';
    throw new Error(
      `${input.TAG} (${input.SHA}) is not the merge commit of a pull request into main or ` +
        `main_v${major}. Nothing is released.`,
    );
  }
  console.log(
    `${input.TAG} is the merge commit of pull request #${String(released.number)} into ${released.base}.`,
  );
} catch (caught) {
  if (!(caught instanceof Error)) {
    throw caught;
  }
  console.error(caught.message);
  process.exitCode = 1;
}
