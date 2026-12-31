// Completes the records of a data release with the list of the Postal Service: the type of each
// ZIP, and the ZIPs that only the list has. Such a ZIP is where the post office that handles its
// mail is: it gets the point, the state and the county of that post office's ZIP.

import type { ListedZip, PostalList } from './postal-service.ts';
import type {
  Batch,
  CountyRecord,
  PointRecord,
  StateRecord,
} from './records.ts';

type Added = ListedZip & { readonly zip: string };

/** The ZIPs that only the list has, by the ZIP of their post office. */
export type Additions = ReadonlyMap<string, readonly Added[]>;

export interface Completion {
  readonly list: PostalList;
  readonly additions: Additions;
}

const NO_AREA = { landM2: 0, waterM2: 0 };

/** What the list adds to the ZIPs that the data has. */
export function additionsTo(
  known: ReadonlySet<string>,
  list: PostalList,
): Additions {
  const additions = new Map<string, readonly Added[]>();
  for (const [zip, listed] of list) {
    const { officeZip } = listed;
    if (officeZip !== undefined && !known.has(zip) && known.has(officeZip)) {
      additions.set(officeZip, [
        ...(additions.get(officeZip) ?? []),
        { ...listed, zip },
      ]);
    }
  }
  return additions;
}

// Military mail leaves the United States at its post office, so its ZIP is in none of the states.
const addedToRegions = <Region extends StateRecord | CountyRecord>(
  records: readonly Region[],
  additions: Additions,
): readonly Region[] =>
  records.flatMap(record =>
    (additions.get(record.zip) ?? [])
      .filter(
        ({ tags, officeState }) =>
          !tags.includes('military') && officeState === record.state,
      )
      .map(({ zip }) => ({ ...record, ...NO_AREA, zip })),
  );

const typed = (
  records: readonly PointRecord[],
  list: PostalList,
): readonly PointRecord[] =>
  records.map(record => ({
    ...record,
    tags: list.get(record.zip)?.tags ?? record.tags,
  }));

const addedPoints = (
  records: readonly PointRecord[],
  additions: Additions,
): readonly PointRecord[] =>
  records.flatMap(record =>
    (additions.get(record.zip) ?? []).map(({ zip, tags }) => ({
      ...record,
      ...NO_AREA,
      zip,
      tags,
    })),
  );

/** The batches to store in the place of one batch of a data release. */
export function completed(
  { part, records }: Batch,
  { list, additions }: Completion,
): readonly Batch[] {
  switch (part) {
    case 'points':
      return [
        { part, records: typed(records, list) },
        { part, records: addedPoints(records, additions) },
      ];
    case 'states':
      return [
        { part, records },
        { part, records: addedToRegions(records, additions) },
      ];
    case 'counties':
      return [
        { part, records },
        { part, records: addedToRegions(records, additions) },
      ];
    case 'boundaries':
      return [{ part, records }];
    default:
      return part satisfies never;
  }
}
