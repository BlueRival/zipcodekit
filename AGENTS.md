# zipcodekit

Home page: https://bluerival.com/oss/zipcodekit. The `homepage` field of `package.json` links to it.

zipcodekit follows the BlueRival open-source SDLC: `checklist.md` in the `bluerival-oss-sdlc` repository of the
BlueRival workspace. doublescore is the reference npm project for every file this repository does not have yet.

CONTRIBUTING.md says how to work on this repository and how a change is released.

## Commands

- `nvm use`: the Node.js version for development, from `.nvmrc`.
- `npm run lint`, `npm run typecheck`, `npm run typecheck:package`, `npm run metrics`, `npm run test:real`: run all
  five before a pull request.
- `npm run metrics` runs the tests and records coverage, test count, test time and the package size in
  `.github/metrics.json`. `npm test` fails when coverage drops below what that file records.

## Pull requests

- Every change has a GitHub issue, and one pull request per issue, from its own branch into `main`. The description
  says `Closes #<number>`, and each commit message starts with `#<number> `.
- The description fills every section of `.github/PULL_REQUEST_TEMPLATE.md`, with exactly one `change_scope:` line
  and a `## Change log` list.
- Never set the version, and never edit `CHANGELOG.md`: the release bot writes it from the `## Change log` section.
- A merged pull request is a release on npm. A pull request merges only through the release queue, after an admin
  approves its head commit: an approving review, or the label `release` on the admin's own pull request.
- An agent never approves or labels a pull request it did not get the admin's go-ahead for.

## Procedures

Read the file in `.agents/` that matches the work before starting it. `.agents/index.md` lists them.
