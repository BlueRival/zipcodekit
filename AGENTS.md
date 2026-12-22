# zipcodekit

Home page: https://bluerival.com/oss/zipcodekit. The `homepage` field of `package.json` links to it.

zipcodekit follows the BlueRival open-source SDLC: `checklist.md` in the `bluerival-oss-sdlc` repository of the
BlueRival workspace. doublescore is the reference npm project for every file this repository does not have yet.

CONTRIBUTING.md says how to work on this repository.

## Commands

- `nvm use`: the Node.js version for development, from `.nvmrc`.
- There is no build or test yet. They come with the first code.

## Pull requests

- Every change has a GitHub issue, and one pull request per issue, from its own branch into `main`. The description
  says `Closes #<number>`, and each commit message starts with `#<number> `.
- The description fills every section of `.github/PULL_REQUEST_TEMPLATE.md`, with exactly one `change_scope:` line
  and a `## Change log` list.
- Never set the version, and never edit `CHANGELOG.md`.
- An agent never approves or labels a pull request it did not get the admin's go-ahead for.
