# zipcodekit

<img src="https://bluerival.com/oss/zipcodekit/_assets/_mascot/icon_center_300.png" alt="The zipcodekit homing pigeon" width="180" align="right">

[![Release](https://github.com/BlueRival/zipcodekit/actions/workflows/release.yml/badge.svg)](https://github.com/BlueRival/zipcodekit/actions/workflows/release.yml)
[![codecov](https://codecov.io/gh/BlueRival/zipcodekit/branch/main/graph/badge.svg)](https://codecov.io/gh/BlueRival/zipcodekit)
[![Quality Gate Status](https://sonarqube.us/api/project_badges/measure?project=BlueRival_zipcodekit&metric=alert_status)](https://sonarqube.us/summary/new_code?id=BlueRival_zipcodekit)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/BlueRival/zipcodekit/badge)](https://scorecard.dev/viewer/?uri=github.com/BlueRival/zipcodekit)
[![OpenSSF Best Practices](https://www.bestpractices.dev/projects/18647/badge)](https://www.bestpractices.dev/projects/18647)
[![Socket Badge](https://badge.socket.dev/npm/package/zipcodekit)](https://badge.socket.dev/npm/package/zipcodekit)

**Zipcode Kit loads US ZIP codes into your own database and keeps the old data live until the new data is ready.**

[Documentation and examples](https://bluerival.com/oss/zipcodekit) &middot; [Change log](https://github.com/BlueRival/zipcodekit/blob/main/CHANGELOG.md)

With one command you can load the US Census Bureau's ZIP code data into PostgreSQL with PostGIS, MongoDB,
MySQL 8.0.26 or newer, or Elasticsearch 9. Then your app can look up ZIP codes in the database you already use.

- **Locations.** Each of the 33,791 ZIP codes has a longitude and latitude.
- **Counties.** 10,186 ZIP codes cross county lines. You get every county each ZIP code covers.
- **Boundaries.** You can load the shapes of the ZIP code areas to find which one contains a point.
- **Table changes.** You can see what Zipcode Kit would change before you let it change anything.
- **Downloads.** Zipcode Kit checks the checksum of each file before loading it.

<br clear="right">

## Install

```sh
npm install zipcodekit @zipcodekit/postgres
```

Zipcode Kit needs Node.js 26 or newer.

Install `zipcodekit` and the connector for your database together. Each connector comes with its own database driver.
Zipcode Kit loads only the connector you ask for.

| Database                | Connector                                                                                    | Name for `--to` |
| ----------------------- | -------------------------------------------------------------------------------------------- | --------------- |
| PostgreSQL with PostGIS | [@zipcodekit/postgres](https://github.com/BlueRival/zipcodekit-postgres-connector)           | `postgres`      |
| MongoDB                 | [@zipcodekit/mongodb](https://github.com/BlueRival/zipcodekit-mongodb-connector)             | `mongodb`       |
| MySQL 8.0.26 or newer   | [@zipcodekit/mysql](https://github.com/BlueRival/zipcodekit-mysql-connector)                 | `mysql`         |
| Elasticsearch 9         | [@zipcodekit/elasticsearch](https://github.com/BlueRival/zipcodekit-elasticsearch-connector) | `elasticsearch` |

MariaDB and OpenSearch don't work with Zipcode Kit.

The first two numbers of the connector's version must match those of `zipcodekit`. For example, use a `0.1.x`
connector with `zipcodekit` `0.1.x`.

## Quick start

```sh
ZIPCODEKIT_URL='postgres://user:password@localhost:5432/mydatabase' npx zipcodekit load --to postgres
# Done. The data of 2026 is live.
```

You now have the location of each ZIP code and the states and counties it covers.

## Commands

| Command         | What it does                                                                |
| --------------- | --------------------------------------------------------------------------- |
| [`load`](#load) | Makes or updates the tables, downloads the files and loads the data.        |
| [`plan`](#plan) | Prints what `load` would run to make or update the tables. Changes nothing. |

## Usage

Both commands get the address of your database from the environment variable `ZIPCODEKIT_URL`. There's no other
way to give Zipcode Kit the address, so your password stays out of the command's arguments.

```sh
export ZIPCODEKIT_URL='postgres://user:password@localhost:5432/mydatabase'
```

You can also run Zipcode Kit without installing either package in your project.

```sh
npx --package zipcodekit@0.1 --package @zipcodekit/postgres@0.1 zipcodekit load --to postgres
```

### load

```sh
npx zipcodekit load --to postgres --include points,states,counties,boundaries
```

Use `--to` to name the connector and `--include` to choose the parts you want, separated by commas.
If you leave out `--include`, you get points, states and counties.

In PostgreSQL, Zipcode Kit keeps its tables in its own schema called `zipcodekit`. The names of its MySQL tables, MongoDB collections and Elasticsearch indexes all start with `zipcodekit`. It doesn't touch anything else in your database.

Your app keeps reading the old data until the new data is complete. If you stop a load halfway through, the live
data stays as it was. You can run the same load again and get the same data.

PostgreSQL, MySQL and Elasticsearch switch all the parts to the new data in one step. MongoDB switches one
collection at a time, so a query can see new data in one collection and old data in another.

Zipcode Kit refuses a second load while one is running. If a file's checksum doesn't match, Zipcode Kit stops
before loading the file.

### plan

```sh
npx zipcodekit plan --to postgres
```

The `plan` command prints what `load` would run to make or update the tables. You can use the same `--include`
option with both commands. If the tables are ready, `plan` prints `Nothing to do.`

If the database owner makes the changes, you can then load the data without changing the structure.

```sh
npx zipcodekit load --to postgres --data-only
```

With `--data-only`, the load stops if the tables are missing or need an update. Run `plan` to see what's missing.

## What's in the 2026 ZIP code data

| Part         |   Rows | Download | What you get                                                                         |
| ------------ | -----: | -------: | ------------------------------------------------------------------------------------ |
| `points`     | 33,791 |   0.7 MB | Longitude, latitude and the land and water areas in square meters for each ZIP code. |
| `states`     | 33,931 |   0.4 MB | One row for each ZIP code in each of its states.                                     |
| `counties`   | 46,960 |   0.7 MB | One row for each ZIP code in each of its counties.                                   |
| `boundaries` | 33,791 |   326 MB | The shape of each ZIP code area, with 51,311,681 points in all.                      |

There are more rows in `states` than there are ZIP codes because 137 ZIP codes cross state lines. The same thing
happens with counties, except there are 10,186 ZIP codes in more than one county.

If you want to find ZIP codes near a point, you only need `points`. If you want to know which ZIP code contains
the point, you need `boundaries`.

We loaded all four parts on a Mac with the database on the same machine. The load took 2 to 4 minutes.
Without the boundaries, it took less than 5 seconds.

Each connector's README has the tables and four queries you can use. We run all four in the connector's tests.

- You can look up a ZIP code.
- You can list every ZIP code in a state.
- You can find ZIP codes near a point, nearest first.
- You can find the ZIP code that contains a point.

## Where the data comes from and which ZIP codes are missing

The US Postal Service doesn't publish ZIP code boundaries. The US Census Bureau draws areas that approximate them.
The Census Bureau calls them ZIP Code Tabulation Areas, or ZCTAs.

A ZIP code that has no area won't be in the data. That includes ZIP codes assigned to PO boxes or to a single
large organization. Zipcode Kit covers the US only.

The 2026 data comes from the Census Bureau's Gazetteer files, its TIGER/Line boundaries and its 2020 files
that match ZIP code areas to states and counties.

The states and counties are still those of 2020. So if you look up a ZIP code in Connecticut, you'll get
Connecticut's old counties.

Our public [GitHub workflow](https://github.com/BlueRival/zipcodekit/actions/workflows/data.yml) builds and signs the files and publishes them in a
[GitHub release](https://github.com/BlueRival/zipcodekit/releases/tag/data-2026). Zipcode Kit checks each file against its published checksum before loading it.

## Writing a connector for another database

If you use another database, you can write a connector that implements the `Connector` interface.

The `zipcodekit` package exports the types `Connect`, `Connector`, `Load`, `Dataset`, `Batch`, `Part` and the
record types. It also exports the constant `PARTS` and the class `ConnectorError`.

The `zipcodekit/test-kit` package entry exports `connectorTests`, the tests your connector must pass.

## Versions and Support

| Version | Branch | What to expect                                      |
| ------- | ------ | --------------------------------------------------- |
| `0.x`   | `main` | A minor release may change how you use Zipcode Kit. |

## Contribute

[CONTRIBUTING.md](https://github.com/BlueRival/zipcodekit/blob/main/CONTRIBUTING.md) covers how to build and test
zipcodekit, how to open a pull request, who may merge it and how we release a change.

## Security

Report a vulnerability privately as described in [SECURITY.md](https://github.com/BlueRival/zipcodekit/blob/main/SECURITY.md).

## License

MIT. See [LICENSE](https://github.com/BlueRival/zipcodekit/blob/main/LICENSE).

The US Census Bureau data is in the public domain.
