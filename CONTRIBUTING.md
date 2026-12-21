# Contributing to zipcodekit

Thank you for helping. Everyone who takes part follows the [code of conduct](CODE_OF_CONDUCT.md).

- To report a bug or ask for a feature, open an issue and pick its form.
- To report a vulnerability, never open an issue: follow [SECURITY.md](SECURITY.md).
- To change the code or the documentation, open a pull request.

zipcodekit has no code yet. The build, the tests and the release automation come with the first code, and this file
will then say how to run them.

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
