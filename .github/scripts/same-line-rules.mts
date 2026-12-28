// Which of the repositories of Zipcode Kit are not on its line: CONTRIBUTING.md, "Versions that
// work together".

/** The version that something is released at. */
export interface Released {
  readonly name: string;
  readonly version: string;
}

const lineOf = (version: string): string =>
  version.split('.').slice(0, 2).join('.');

/** One sentence for each that has another major or minor version than the first. */
export const strays = ([
  first,
  ...others
]: readonly Released[]): readonly string[] =>
  others
    .filter(({ version }) => lineOf(version) !== lineOf(first?.version ?? ''))
    .map(
      ({ name, version }) =>
        `${name} is at ${version}, and ${first?.name ?? ''} at ${first?.version ?? ''}. Release all of them with one minor version.`,
    );

/** The database packages that a page names, each one once. Throws when it names none. */
export function databasePackages(page: string): readonly string[] {
  const names = new Set(page.match(/@zipcodekit\/[a-z][a-z\d-]*/gu));
  if (names.size === 0) {
    throw new Error('The page names no @zipcodekit/<database> package.');
  }
  return [...names];
}
