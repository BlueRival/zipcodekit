// The test time ratchet. CI measures how long its own run took, from the first job created to
// the last job completed, and ratchet.mts reports that against the limit in
// .github/test-time.json. How long a run waits for runners depends on GitHub and on the
// other runs of the account, not on the code.

/** The file that holds the limit, named in every report. */
export const LIMIT_FILE = '.github/test-time.json';

/** A job of the run that has completed, with GitHub's times of it. */
export interface TimedJob {
  readonly name: string;
  readonly createdAt: string;
  readonly startedAt: string;
  readonly completedAt: string;
}

export interface TestTime {
  /** From the first job created to the last job completed. */
  readonly wallSeconds: number;
  /** The time every job ran, added up: what the run took from the runners. */
  readonly runnerSeconds: number;
  /** The job that ran longest. */
  readonly longest: { readonly name: string; readonly seconds: number };
}

const NO_JOB = { name: 'none', seconds: 0 };

const seconds = (from: string, to: string): number =>
  (Date.parse(to) - Date.parse(from)) / 1000;

/** How long the run took, from its completed jobs. */
export function testTime(jobs: readonly TimedJob[]): TestTime {
  if (jobs.length === 0) {
    return { wallSeconds: 0, runnerSeconds: 0, longest: NO_JOB };
  }
  const first = Math.min(...jobs.map(job => Date.parse(job.createdAt)));
  const last = Math.max(...jobs.map(job => Date.parse(job.completedAt)));
  const ran = jobs.map(job => ({
    name: job.name,
    seconds: seconds(job.startedAt, job.completedAt),
  }));
  const longest = ran.reduce((a, b) => (b.seconds > a.seconds ? b : a), NO_JOB);
  return {
    wallSeconds: (last - first) / 1000,
    runnerSeconds: ran.reduce((sum, job) => sum + job.seconds, 0),
    longest,
  };
}
