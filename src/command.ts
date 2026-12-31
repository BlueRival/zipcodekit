// The command line: what a person may type, and what it means.

import { parseArgs } from 'node:util';
import { z } from 'zod';
import type { Connect, Connector } from './connector.ts';
import { destinationSchema, refuseUnusedNames } from './destination.ts';
import type { DataRelease } from './download.ts';
import { connectorNameSchema } from './find-connector.ts';
import { loadParts } from './load.ts';
import { parseWith } from './parse.ts';
import { type Part, PARTS } from './records.ts';

export const HELP = `Zipcode Kit loads US ZIP codes into your own database.

Usage:
  zipcodekit load --to <connector> [options]
  zipcodekit plan --to <connector> [options]

Commands:
  load   Zipcode Kit creates or updates the tables.
         It downloads the files and loads the data.
         The type of each ZIP code comes from the list of the
         US Postal Service, which your computer downloads from there.
         Your app can read the old data until the new data is ready.
  plan   Zipcode Kit shows what load would run to create or update the tables.
         It leaves your database unchanged.

Options:
  --to <connector>    Choose postgres, mongodb, mysql, mariadb,
                      elasticsearch or opensearch.
                      Install its connector, such as @zipcodekit/postgres.
  --include <parts>   Separate the parts you want with commas.
                      The default is points,states,counties.
                      To load all four, use points,states,counties,boundaries.
  --database <name>   Choose a database without changing ZIPCODEKIT_URL.
                      PostgreSQL, MySQL and MariaDB need an existing database.
                      MongoDB creates the database if needed.
                      Elasticsearch and OpenSearch reject --database.
  --schema <name>     Choose a PostgreSQL schema for the tables.
                      Zipcode Kit creates the schema if needed.
  --tables <names>    Name tables, collections or index aliases with part=name.
                      Use commas, as in points=zip_points,states=zip_states.
                      Name only parts you're loading.
  --data-only         Load data without changing the table structure.
                      The load stops if tables are missing or need changes.
  --help              Show this help.
  --version           Show the version of Zipcode Kit.

Environment:
  ZIPCODEKIT_URL      Set this to your database address, including your
                      username and password.`;

/** Everything the command uses from outside. */
export interface World {
  readonly args: readonly string[];
  readonly env: Readonly<Record<string, string | undefined>>;
  /** The version of zipcodekit. */
  readonly version: string;
  /** Loads the connector with that name. */
  readonly find: (name: string) => Promise<Connect>;
  readonly release: DataRelease;
  /** The page of the Postal Service that links to its list of ZIP codes. */
  readonly postalServicePage: string;
  /** An empty folder for downloads. */
  readonly folder: string;
  readonly print: (text: string) => void;
}

const MAX_URL = 2000;
const DEFAULT_PARTS = 'points,states,counties';

const partsSchema = z
  .string()
  .transform(text => text.split(',').map(part => part.trim()))
  .pipe(z.array(z.enum(PARTS)).min(1))
  // In the order of PARTS, each once.
  .transform(asked => PARTS.filter(part => asked.includes(part)))
  .readonly();

const requestSchema = z.strictObject({
  command: z.enum(['load', 'plan'], 'Give a command: load or plan.'),
  to: z
    .string('Name the connector with --to, for example --to postgres.')
    .pipe(connectorNameSchema),
  include: partsSchema,
  destination: destinationSchema,
  dataOnly: z.boolean(),
  url: z
    .string('Set ZIPCODEKIT_URL to the address of the database.')
    .min(1)
    .max(MAX_URL),
});

type Request = z.output<typeof requestSchema>;

function parseLine(args: readonly string[]): ReturnType<
  typeof parseArgs<{
    options: {
      to: { type: 'string' };
      include: { type: 'string'; default: string };
      database: { type: 'string' };
      schema: { type: 'string' };
      tables: { type: 'string' };
      'data-only': { type: 'boolean'; default: boolean };
      help: { type: 'boolean'; default: boolean };
      version: { type: 'boolean'; default: boolean };
    };
    allowPositionals: true;
  }>
> {
  return parseArgs({
    args: [...args],
    allowPositionals: true,
    options: {
      to: { type: 'string' },
      include: { type: 'string', default: DEFAULT_PARTS },
      database: { type: 'string' },
      schema: { type: 'string' },
      tables: { type: 'string' },
      'data-only': { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
      version: { type: 'boolean', default: false },
    },
  });
}

function refuseMissingParts(
  asked: readonly Part[],
  connector: Connector,
  name: string,
): void {
  const missing = asked.filter(part => !connector.parts.includes(part));
  if (missing.length > 0) {
    throw new Error(`${name} cannot hold: ${missing.join(', ')}.`);
  }
}

async function carryOut(
  { command, to, include: parts, dataOnly }: Request,
  connector: Connector,
  world: World,
): Promise<void> {
  const { print } = world;
  refuseMissingParts(parts, connector, to);
  if (command === 'plan') {
    const steps = await connector.plan(parts);
    print(steps.length === 0 ? 'Nothing to do.' : steps.join('\n\n'));
    return;
  }
  const { release, postalServicePage, folder } = world;
  const year = await loadParts({
    connector,
    release,
    postalServicePage,
    parts,
    dataOnly,
    folder,
    report: print,
  });
  print(`Done. The data of ${String(year)} is live.`);
}

interface Line {
  readonly values: Readonly<ReturnType<typeof parseLine>['values']>;
  readonly positionals: readonly string[];
}

// What the line and the environment ask for, checked.
function readRequest(
  { values, positionals }: Line,
  env: World['env'],
): Request {
  const [command, ...extra] = positionals;
  if (extra.length > 0) {
    throw new Error(`Not understood: ${extra.join(' ')}. See --help.`);
  }
  const { to, include, database, schema, tables } = values;
  const asked = parseWith(
    requestSchema,
    {
      command,
      to,
      include,
      destination: { database, schema, tables },
      dataOnly: values['data-only'],
      url: env['ZIPCODEKIT_URL'],
    },
    'The command cannot run',
  );
  refuseUnusedNames(asked.destination.tables, asked.include);
  return asked;
}

/** Runs the command. Throws an error whose message is for the person who typed it. */
export async function runCommand(world: World): Promise<void> {
  const { args, env, version, find, print } = world;
  const line = parseLine(args);
  if (line.values.help || line.values.version) {
    print(line.values.help ? HELP : version);
    return;
  }
  const asked = readRequest(line, env);
  const connect = await find(asked.to);
  const connector = await connect(asked.url, asked.destination);
  try {
    await carryOut(asked, connector, world);
  } finally {
    await connector.close();
  }
}
