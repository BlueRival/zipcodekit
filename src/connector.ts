// The one interface between the command and a database. The command knows no database: it finds
// the entry @zipcodekit/<name>/connector, calls its connect(), and uses what it gets through this
// interface only. A connector owns everything in its database: tables, types, indexes,
// mappings and migrations.

import type { Batch, Part } from './records.ts';

/**
 * Where a person wants the data. The connector has a default for everything that is absent. It
 * refuses with `not_supported` what its database does not have.
 */
export interface Destination {
  /** The database, when it is not the one in the address. */
  readonly database?: string | undefined;
  /** The schema inside the database. */
  readonly schema?: string | undefined;
  /** The names of the tables, or of what the database has in the place of tables. */
  readonly tables?: Tables | undefined;
}

export type Tables = Readonly<Partial<Record<Part, string>>>;

/** The parts that a load brings, and the year of the data. */
export interface Dataset {
  readonly year: number;
  readonly parts: readonly Part[];
}

/**
 * One load. Until commit() everyone who reads the database sees the data that was there before.
 * A load that is never committed changes nothing, also when the program ends without a word.
 */
export interface Load {
  /** Stores records. Every record of a load is new: none is written twice. */
  write(batch: Batch): Promise<void>;
  /** Makes the parts of this load the live ones, all at once. */
  commit(): Promise<void>;
  /** Takes back what was written. */
  rollback(): Promise<void>;
}

/** A connection to one database. */
export interface Connector {
  /** The parts that this database can hold. The command asks for no other. */
  readonly parts: readonly Part[];
  /** Where a person finds each part: the name of its table, as the database shows it. */
  readonly tables: Readonly<Record<Part, string>>;
  /** What prepare() would run now, for a person to read or run. Changes nothing. */
  plan(parts: readonly Part[]): Promise<readonly string[]>;
  /**
   * Makes the structure that these parts need, or brings an older one up to date. Changes only
   * what a connector made.
   */
  prepare(parts: readonly Part[]): Promise<void>;
  /** The year of the data that is live, for each part that has data. */
  live(): Promise<Readonly<Partial<Record<Part, number>>>>;
  /**
   * Starts a load that replaces the parts it names, and leaves the others as they are. Clears
   * what a load that never ended has left. Refuses while another load is running.
   */
  begin(dataset: Dataset): Promise<Load>;
  /** Ends the connection. */
  close(): Promise<void>;
}

/**
 * What the entry `connector` of a package exports as `connect`. Two destinations never touch each
 * other's data, also when they are in one database.
 */
export type Connect = (
  url: string,
  destination?: Destination,
) => Promise<Connector>;

/**
 * Why a connector cannot go on:
 *
 * - `unreachable`: no database answers at the address.
 * - `denied`: the database refuses the user, or something the user may not do.
 * - `not_prepared`: the structure is missing or too old. prepare() makes it.
 * - `newer_layout`: a newer version of the connector made the structure.
 * - `name_taken`: something else has a name that the structure needs: a table that no connector
 *   made, or one that holds another part.
 * - `not_supported`: the database lacks something the connector or the destination needs.
 * - `busy`: another load is running.
 * - `in_use`: something of the person points at a ZIP that is not in the new data.
 */
export type ConnectorErrorCode =
  | 'unreachable'
  | 'denied'
  | 'not_prepared'
  | 'newer_layout'
  | 'name_taken'
  | 'not_supported'
  | 'busy'
  | 'in_use';

/** An expected failure. Its message says what to do, and never holds the address. */
export class ConnectorError extends Error {
  override readonly name = 'ConnectorError';
  readonly code: ConnectorErrorCode;

  constructor(code: ConnectorErrorCode, message: string, cause?: Error) {
    super(message, { cause });
    this.code = code;
  }
}
