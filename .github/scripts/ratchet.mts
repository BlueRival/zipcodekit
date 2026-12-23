// How a time ratchet reports a time against its limit. The limit only comes down: when the
// time is a whole minute under it, the report says how far. Over the limit is a warning and
// never a failure, because the times measured here depend on GitHub and npm as much as on
// the code.

const SECONDS_PER_MINUTE = 60;

export interface RatchetReport {
  readonly level: 'warning' | 'notice';
  readonly text: string;
}

/** A limit in whole minutes, and the file that holds it, named in every report. */
export interface TimeLimit {
  readonly minutes: number;
  readonly file: string;
}

const minutes = (seconds: number): string =>
  (seconds / SECONDS_PER_MINUTE).toFixed(1);

/** What `what` taking `seconds` says against the limit. */
export function ratchetReport(
  what: string,
  seconds: number,
  limit: TimeLimit,
): RatchetReport {
  const took = `${what} took ${minutes(seconds)} minutes`;
  const bar = String(limit.minutes);
  if (seconds > limit.minutes * SECONDS_PER_MINUTE) {
    return {
      level: 'warning',
      text: `${took}, over the limit of ${bar} minutes in ${limit.file}.`,
    };
  }
  const lower = Math.ceil(seconds / SECONDS_PER_MINUTE);
  if (lower < limit.minutes) {
    return {
      level: 'notice',
      text: `${took}. The limit in ${limit.file} can come down from ${bar} to ${String(lower)} minutes.`,
    };
  }
  return {
    level: 'notice',
    text: `${took}, within the limit of ${bar} minutes in ${limit.file}.`,
  };
}
