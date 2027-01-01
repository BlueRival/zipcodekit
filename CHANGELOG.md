# Change log

## 0.5.8 - 2027-01-01

- SECURITY.md says that version 0 is strictly for non-production use, and that all our software is used at your own risk and has no warranty.
- SECURITY.md no longer promises a time for an answer or a fix for version 0.

## 0.5.7 - 2026-12-31

- Added: `load` takes the type of each ZIP code from the US Postal Service's own list, which your computer downloads from there. `single-organization` and `military` are in use now.
- Added: 583 more ZIP codes, 573 of them military. Every ZIP code on the Postal Service's list is in.
- Changed: `load` needs to reach postalpro.usps.com, unless you load only `boundaries`.

## 0.5.6 - 2026-12-31

- Internal: the data builder can read the type of each ZIP code from a list.

## 0.5.5 - 2026-12-31

- Internal: the release workflow is on version 0.0.13 of the shared workflow.

## 0.5.4 - 2026-12-31

- Every ZIP code has a type tag. A ZIP code whose type is unknown is `standard` by default; before, its list of tags was empty.
- Documentation: how often each tag is right.

## 0.5.3 - 2026-12-31

- Internal: the data builder tags a ZIP code of unknown type as `standard`.

## 0.5.2 - 2026-12-29

- The README shows how to look up ZIP codes with the client instead of SQL.
- Corrected examples, counts, load times and version rules in the documentation. A test now runs every example on the released data.

## 0.5.1 - 2026-12-29

- Added: Zipcode Kit loads 7,411 more ZIP codes, such as those for PO boxes and for single organizations. There are 41,202 now. The new ones have a location, but no area and no boundary.
- Added: each ZIP code has tags that say who gets mail there, `standard` or `po-box`, when the type is known.
- Changed: a search for ZIP codes near a place also finds ZIP codes without an area. Keep those with land above 0 to leave them out.
- Upgrade: load the data with this version first, then update the connector in your app. The 0.5 client refuses to look up points in data that 0.4 loaded.

## 0.5.0 - 2026-12-29

- Added: The points have `tags`, a list with the type of the ZIP code. It is empty until the data with every ZIP code is out.
- Added: The tests for connectors check that the tags are stored.
- Changed: Version 0.5 in all Zipcode Kit packages, because the tables of the points have a new column for the tags.

## 0.4.11 - 2026-12-29

- Changed: The project page on the website shows what Zipcode Kit is for in three short parts. The instructions are in the guides.

## 0.4.10 - 2026-12-28

- Added: The project page on the website lists the six database packages with their versions.

## 0.4.9 - 2026-12-28

- Changed: the license is now the Apache License 2.0, which includes a patent grant. It was MIT. Versions up to 0.4.8 stay under MIT.

## 0.4.8 - 2026-12-28

- Changed: The mascot, the homing pigeon, has the US flag on its helmet.

## 0.4.7 - 2026-12-28

- Fixed: The weekly check that all packages of Zipcode Kit have the same minor version runs again.

## 0.4.6 - 2026-12-28

- Added: The page about the app client shows 24 examples of versions that do and don't work together.

## 0.4.5 - 2026-12-28

- Changed: The documentation says why answers very close to a boundary can differ: each database calculates GPS boundaries its own way.

## 0.4.4 - 2026-12-28

- Fixed: The website shows the page about all databases.

## 0.4.3 - 2026-12-28

- Added: The test kit has `databaseTests`, the tests that every connector to a real database passes.

## 0.4.2 - 2026-12-28

- Changed: The website has one page for all databases, with a selector where they differ.

## 0.4.1 - 2026-12-27

- Internal: Coverage has a floor of 90 percent, and the number of tests is not recorded.

## 0.4.0 - 2026-12-27

- Changed: Version 0.4 goes with version 0.4 of the `@zipcodekit/<database>` packages, where `openClient()` is now called `connect()`. The `zipcodekit` command works as before. All Zipcode Kit packages share one minor version, so this one moves with them.

## 0.3.1 - 2026-12-27

- Added: The documentation covers the client that looks up ZIP codes without a query.

## 0.3.0 - 2026-12-27

- Changed: zipcodekit loads the connector from the entry `connector` of a database package. Update zipcodekit and your `@zipcodekit/<database>` package together.

## 0.2.8 - 2026-12-26

- Changed: The documentation and the website write the project's name as Zipcode Kit.

## 0.2.7 - 2026-12-26

- Added: The documentation and the help of the command cover the connectors for OpenSearch and MariaDB.

## 0.2.6 - 2026-12-26

- Changed: The README explains what a ZIP code is, shows three common uses with queries and answers, and says how to get newer data.

## 0.2.5 - 2026-12-25

- Internal: The menu of the website shows the name Zipcode Kit.

## 0.2.4 - 2026-12-25

- Added: The test kit checks that a reader never sees a mix of old and new data, and that a reload updates each ZIP code.

## 0.2.3 - 2026-12-25

- Internal: The web page shows the name Zipcode Kit as its main title.

## 0.2.2 - 2026-12-25

- Internal: The overview of the web page has one paragraph per point.

## 0.2.1 - 2026-12-25

- Internal: CI tests the oldest and the latest release of each supported Node.js line.

## 0.2.0 - 2026-12-25

- Added: `--database`, `--schema` and `--tables` choose the database, the schema and the names of the tables, collections or index aliases.
- Added: `load` prints where each part of the data goes.
- Changed: Connectors of version 0.1 do not work with this version. Update the connector too.

## 0.1.13 - 2026-12-25

- Internal: The project's web pages explain how the tool works, in plain words.

## 0.1.12 - 2026-12-25

- Fixed: the package installs and runs on Node.js 22 and 24, not only on 26.

## 0.1.11 - 2026-12-24

- Internal: the page on bluerival.com lists the four database packages.

## 0.1.10 - 2026-12-24

- Internal: the documents say who may approve a pull request, and that nobody bypasses a test.

## 0.1.9 - 2026-12-24

- Internal: the code owner is the `maintainers` team.

## 0.1.8 - 2026-12-24

- Internal: the data builder imports its list of sources.

## 0.1.7 - 2026-12-24

- Fixed: a control character in a name of the data is refused before it reaches the database.

## 0.1.6 - 2026-12-24

- Internal: a test checks the pages for bluerival.com.

## 0.1.5 - 2026-12-24

- Internal: a page for each connector on bluerival.com.

## 0.1.4 - 2026-12-24

- Internal: the page on bluerival.com is built from this repository.

## 0.1.3 - 2026-12-24

- The README explains the command, the data and its limits.

## 0.1.2 - 2026-12-24

- Fixed: a place name with a Unicode line separator no longer stops a load.
- Loading reads the data files faster.

## 0.1.1 - 2026-12-24

- Internal: analyze the code with SonarQube Cloud.

## 0.1.0 - 2026-12-24

- Added: the command `zipcodekit load`, which loads US ZIP codes into a database, and `zipcodekit plan`, which prints what it would create.
- Added: the connector interface, and `zipcodekit/test-kit` to test a connector with.
- Removed: `distanceKm`, and loading the package with `require`.

## 0.0.4 - 2026-12-24

- Internal: build the ZIP data files from the files of the US Census Bureau.

## 0.0.3 - 2026-12-24

- Internal: remove the checks that the shared workflow replaces.

## 0.0.2 - 2026-12-23

- Internal: releases come from the workflow that BlueRival open-source projects share.
