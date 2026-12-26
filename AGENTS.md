# Zipcode Kit

Home page: https://bluerival.com/oss/zipcodekit. The `homepage` field of `package.json` links to it.

Zipcode Kit follows the BlueRival open-source SDLC: `checklist.md` in the `bluerival-oss-sdlc` repository of the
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
- A merged pull request is a release on npm. A pull request merges only through the release queue, after its head
  commit is approved. CONTRIBUTING.md, under "Releases", says who may approve.
- An AI agent directed by an owner or a release manager approves its own finished work and internal work with the label
  `release`, without asking anyone. It never approves, labels or merges a pull request from the public: that waits for an
  owner.
- Nobody bypasses a test. Only an owner approves skipping one, case by case.

## Procedures

Read the file in `.agents/` that matches the work before starting it. `.agents/index.md` lists them.
