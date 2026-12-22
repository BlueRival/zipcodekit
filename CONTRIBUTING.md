# Contributing to zipcodekit

Thank you for helping. Everyone who takes part follows the [code of conduct](CODE_OF_CONDUCT.md).

- To report a bug or ask for a feature, open an issue and pick its form.
- To report a vulnerability, never open an issue: follow [SECURITY.md](SECURITY.md).
- To change the code or the documentation, open a pull request.

## Build and test

Use the Node.js version in `.nvmrc`, then run `npm ci`.

| Command                     | What it does                                                                                      |
| --------------------------- | ------------------------------------------------------------------------------------------------- |
| `npm run build`             | Compiles `src` into `dist`.                                                                       |
| `npm run format`            | Formats every file with Prettier.                                                                 |
| `npm run lint`              | Builds the package, then runs oxlint and refuses comments that switch a check off.                |
| `npm run typecheck`         | Checks the types of the code and its tests.                                                       |
| `npm run typecheck:package` | Checks the built package as a user of it sees it, and that wrong uses of it do not compile.       |
| `npm test`                  | Runs the tests. Fails when coverage drops below `.github/metrics.json`.                           |
| `npm run metrics`           | Runs the tests and records coverage, tests and package size in `.github/metrics.json`.            |
| `npm run test:real`         | Packs the package as it is published, installs it, and loads it with `require` and with `import`. |

- Write the test first and see it fail.
- The code has no `any`, no `unknown`, no type assertion, no `!` after a value, and no function that calls itself. The
  linter refuses each one.
- A commit runs the formatter, the linter and the type check. GitHub runs every check on each pull request, and the
  tests on every Node.js line that Node.js still supports.

The release automation does not exist yet.

## Open a pull request

1. Fork the repository on GitHub, make a branch from `main`, and open a pull request against `main`.
2. Fill in every section of the pull request template.
3. The description states the scope of the change on one line: `change_scope: revision`, `change_scope: minor` or
   `change_scope: major`.
4. The section `## Change log` lists each thing a user of zipcodekit would notice, one item each. A change with
   nothing for users has one item that starts with `Internal:`.
5. Do not set the version, and do not edit `CHANGELOG.md`. The release bot will write them.

## Who may merge

Anyone may fork this repository, open a pull request, and review one. Only an organization admin decides what merges
into `main`. A pull request from anyone outside the `owners` team merges only after an admin approves its current head
commit, in person.
