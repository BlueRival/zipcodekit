// Finds the package of a connector where it is installed, and loads that one package only.

import { createRequire } from 'node:module';
import { join, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { z } from 'zod';
import type { Connect } from './connector.ts';
import { messageOf, parseWith } from './parse.ts';

const MAX_NAME = 50;

/** The name of a connector, as a person gives it: `postgres`. */
export const connectorNameSchema = z
  .string()
  .regex(
    /^[a-z][a-z\d-]*$/u,
    'The name of a connector has only a-z, 0-9 and -.',
  )
  .max(MAX_NAME);

// What the package exports. A function has no schema, so this one asks only that it is one.
const moduleSchema = z.object({
  connect: z.custom<Connect>(value => typeof value === 'function'),
});

const errorSchema = z.object({ code: z.string() });

/** Where the command is, and where it was started. */
export interface Places {
  /** The folder of the zipcodekit package. */
  readonly home: string;
  /** The folder the person is in. */
  readonly current: string;
  /** The version of zipcodekit. */
  readonly version: string;
}

const packageOf = (name: string): string => `@zipcodekit/${name}`;

function resolveFrom(folder: string, name: string): string | undefined {
  try {
    return createRequire(join(folder, 'package.json')).resolve(packageOf(name));
  } catch (caught) {
    const { data } = errorSchema.safeParse(caught);
    if (data?.code === 'MODULE_NOT_FOUND') {
      return undefined;
    }
    throw caught;
  }
}

/** The command that installs the connector next to this zipcodekit. */
export function installCommand(name: string, places: Places): string {
  const [major = '', minor = ''] = places.version.split('.');
  const wanted = `${packageOf(name)}@${major}.${minor}`;
  const [root = '', ...inside] = places.home.split(`${sep}node_modules${sep}`);
  if (root.includes(`${sep}_npx${sep}`)) {
    return `npx --package zipcodekit@${major}.${minor} --package ${wanted} zipcodekit`;
  }
  const isProject =
    inside.length > 0 && `${places.current}${sep}`.startsWith(`${root}${sep}`);
  return isProject ? `npm install ${wanted}` : `npm install --global ${wanted}`;
}

/** The connect() of a connector. Throws an error that says how to install a missing one. */
export async function findConnector(
  name: string,
  places: Places,
): Promise<Connect> {
  const file =
    resolveFrom(places.home, name) ?? resolveFrom(places.current, name);
  if (file === undefined) {
    throw new Error(
      `The connector ${name} is not installed. Install it with:\n\n  ${installCommand(name, places)}`,
    );
  }
  try {
    return parseWith(
      moduleSchema,
      await import(pathToFileURL(file).href),
      'It is not a connector',
    ).connect;
  } catch (caught) {
    throw new Error(
      `The connector ${name} is installed, but it does not load: ${messageOf(caught)}`,
      { cause: caught },
    );
  }
}
