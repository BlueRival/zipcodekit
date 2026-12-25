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

export const HELP = `Loads US ZIP codes into your own database.

Usage:
  zipcodekit load --to <connector> [options]
  zipcodekit plan --to <connector> [options]

Commands:
  load   Makes or updates the tables, downloads the data, and loads it. The data
         that was there stays live until the new data is complete.
  plan   Prints what load would run to make or update the tables. Changes nothing.

Options:
  --to <connector>    The database: postgres, mongodb, mysql or elasticsearch. Each is a
                      package of its own, such as @zipcodekit/postgres.
  --include <parts>   What to load, divided by commas: points, states, counties,
                      boundaries. Without it: points,states,counties.
  --database <name>   The database, when it is not the one in the address. For postgres,
                      mysql and mongodb.
  --schema <name>     The schema that holds the tables. For postgres.
  --tables <names>    Your own names for the tables, the collections or the indexes, divided
                      by commas: points=zip_points,states=zip_states.
  --data-only         Does not touch the tables. They must be there.
  --help              Prints this text.
  --version           Prints the version.

Environment:
  ZIPCODEKIT_URL      The address of the database, with the user and the password.
`;

/** Everything the command uses from outside. */
export interface World {
  readonly args: readonly string[];
  readonly env: Readonly<Record<string, string | undefined>>;
  /** The version of zipcodekit. */
  readonly version: string;
  /** Loads the connector with that name. */
  readonly find: (name: string) => Promise<Connect>;
  readonly release: DataRelease;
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
  const { release, folder } = world;
  const year = await loadParts({
    connector,
    release,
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
