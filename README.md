# Zipcode Kit

<img src="https://bluerival.com/oss/zipcodekit/_assets/_mascot/icon_center_300.png" alt="The Zipcode Kit homing pigeon" width="180" align="right">

[![Release](https://github.com/BlueRival/zipcodekit/actions/workflows/release.yml/badge.svg)](https://github.com/BlueRival/zipcodekit/actions/workflows/release.yml)
[![codecov](https://codecov.io/gh/BlueRival/zipcodekit/branch/main/graph/badge.svg)](https://codecov.io/gh/BlueRival/zipcodekit)
[![Quality Gate Status](https://sonarqube.us/api/project_badges/measure?project=BlueRival_zipcodekit&metric=alert_status)](https://sonarqube.us/summary/new_code?id=BlueRival_zipcodekit)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/BlueRival/zipcodekit/badge)](https://scorecard.dev/viewer/?uri=github.com/BlueRival/zipcodekit)
[![Socket Badge](https://badge.socket.dev/npm/package/zipcodekit)](https://badge.socket.dev/npm/package/zipcodekit)

**Zipcode Kit loads US ZIP codes into your own database and keeps the old data live until the new data is ready.**

[Documentation and examples](https://bluerival.com/oss/zipcodekit) &middot; [Change log](https://github.com/BlueRival/zipcodekit/blob/main/CHANGELOG.md)

With one command you can load US ZIP code data into PostgreSQL with PostGIS,
MongoDB, MySQL 8.0.26 or newer, MariaDB 10.11 or newer, Elasticsearch 9 or OpenSearch.
For OpenSearch, use version 3 or a 2.x release starting with 2.19.
Each database package has a client that lets your Node.js app look up ZIP codes
in the database you already use without writing queries.

The US Census Bureau is the government office that counts the people of the US.
PostGIS is a PostgreSQL extension that adds map data types and distance queries.
The `load` command enables PostGIS if it's installed on the server and your database user has permission.

- **Locations.** You get a point on the map for each of more than 41,000 ZIP codes.
- **Counties.** US states are divided into counties for local government.
  You get the counties a ZIP code covers when county records are available.
- **Boundaries.** You can load the shapes of the ZIP code areas to find which one contains a point.
- **Table changes.** You can see what Zipcode Kit would change before you let it change anything.
- **Downloads.** Your computer downloads the ZIP code types from the US Postal Service.
  Zipcode Kit checks the checksum of every other file before loading it.

<br clear="right">

## What is a ZIP code?

A ZIP code is a five-digit US postal code. ZIP stands for Zone Improvement Plan.
The US Postal Service assigns ZIP codes to sort and deliver mail.

A US address ends with the city, the two letters for the state and the ZIP code.
In `Denver, CO 80203`, `CO` stands for Colorado.

- **Keep all five digits as text.** Boston's `02108` becomes `2108` as a number, so the lookup fails.
  If someone enters a longer code called ZIP+4, such as `80203-1234`, look up just the first five digits.
- **Allow more than one match.** A ZIP code can cover several counties or even parts of several states.
  Use the `states` data to look up all the states a ZIP code covers.
- **A valid ZIP code can be missing.** Some ZIP codes in the data may also be out of use.
  Don't reject an address just because the lookup failed.

## Install

```sh
npm install zipcodekit @zipcodekit/postgres
```

Zipcode Kit needs Node.js 22 or newer.

A connector is the package that lets Zipcode Kit write to your database.
Install `zipcodekit` and the connector for your database together. Each connector comes with its own database
driver. Zipcode Kit loads only the connector you ask for.

| Database                                    | Connector                                  | Name for `--to` |
| ------------------------------------------- | ------------------------------------------ | --------------- |
| PostgreSQL with PostGIS                     | [@zipcodekit/postgres][postgres]           | `postgres`      |
| MongoDB                                     | [@zipcodekit/mongodb][mongodb]             | `mongodb`       |
| MySQL 8.0.26 or newer                       | [@zipcodekit/mysql][mysql]                 | `mysql`         |
| MariaDB 10.11 or newer                      | [@zipcodekit/mariadb][mariadb]             | `mariadb`       |
| Elasticsearch 9                             | [@zipcodekit/elasticsearch][elasticsearch] | `elasticsearch` |
| OpenSearch 3 or 2.19 and later 2.x releases | [@zipcodekit/opensearch][opensearch]       | `opensearch`    |

[postgres]: https://github.com/BlueRival/zipcodekit-postgres-connector
[mongodb]: https://github.com/BlueRival/zipcodekit-mongodb-connector
[mysql]: https://github.com/BlueRival/zipcodekit-mysql-connector
[mariadb]: https://github.com/BlueRival/zipcodekit-mariadb-connector
[elasticsearch]: https://github.com/BlueRival/zipcodekit-elasticsearch-connector
[opensearch]: https://github.com/BlueRival/zipcodekit-opensearch-connector

The first two numbers of the connector's version must match those of `zipcodekit`. For example, use a `0.5.x`
connector with `zipcodekit` `0.5.x`.

## Quick start

```sh
ZIPCODEKIT_URL='postgres://user:password@localhost:5432/mydatabase' npx zipcodekit load --to postgres
# Done. The data of 2026 is live.
```

A default load gives you a point and state records for each ZIP code, plus county records where available.

Use the client from your database package to look up a ZIP code in your Node.js app.

```ts
import { connect } from '@zipcodekit/postgres';

const url = 'postgres://user:password@localhost:5432/mydatabase';
const zips = await connect({ url });

try {
  console.log(await zips.find('80203'));
  // {
  //   zip: '80203',
  //   lon: -104.982764,
  //   lat: 39.731419,
  //   landM2: 2830222,
  //   waterM2: 0,
  //   tags: ['standard'],
  // }
} finally {
  await zips.close();
}
```

## Three ways to use ZIP codes in your app

These JavaScript and TypeScript lookups work with all six databases. Use `zips`, the client from
[Quick start](#quick-start). Put each lookup inside its `try` block so it runs before `zips.close()`.

### Find stores near a customer

Keep a ZIP code for each store. The example trims spaces from the customer's entry and keeps the first five
digits so it can look up a ZIP+4 entry like `80203-1234`.

For each store, `distance(from, to)` gives the kilometers between the customer's ZIP code point and the
store's ZIP code point. It returns `undefined` if either ZIP code is missing from the data.

The example skips stores whose ZIP codes are missing from the data and sorts the rest by distance,
nearest first.

```ts
const stores = [
  { name: 'Boulder', zip: '80302' },
  { name: 'Capitol Hill', zip: '80218' },
  { name: 'Union Station', zip: '80202' },
];

const zip = '80203-1234'.trim().slice(0, 5);
const found = [];
for (const store of stores) {
  const kilometers = await zips.distance(zip, store.zip);
  if (kilometers !== undefined) {
    found.push({ ...store, kilometers });
  }
}
found.sort((a, b) => a.kilometers - b.kilometers);

console.log(
  found.map(({ name, kilometers }) => `${name}: ${kilometers.toFixed(1)} km`),
);
// ['Capitol Hill: 1.0 km', 'Union Station: 2.6 km', 'Boulder: 45.2 km']
```

For a ZIP code with an area, the point is at or near the middle of that area. Two customers in the same
ZIP code get the same distances.

If the customer's ZIP code is missing from the data, the list is empty. Ask for a nearby ZIP code or city,
or show all stores.

#### Find ZIP code points near a store

Use `near(place, kilometers)` to find ZIP code points within that distance of a place, nearest first.
Longitude measures how far east or west a place is. Latitude measures how far north or south it is.
Both are in degrees.

The example uses `landM2 > 0` to keep ZIP codes with land area. Without the filter, the list also includes
nearby ZIP codes without an area. It has 27 ZIP codes instead of 7.

```ts
const nearby = await zips.near({ lon: -104.98, lat: 39.74 }, 2);
const withArea = nearby.filter(({ landM2 }) => landM2 > 0);
console.log(withArea.map(({ zip }) => zip));
// ['80264', '80290', '80203', '80293', '80218', '80294', '80202']
```

### Fill in the state and county on a form

Use `states(zip)` and `counties(zip)` to find the choices for each field. Each list puts the state or county
with the most land in that ZIP code first.

```ts
const states = await zips.states('80002');
console.log(states.map(({ name }) => name));
// ['Colorado']

const counties = await zips.counties('80002');
console.log(counties.map(({ name, state }) => `${name}, ${state}`));
// ['Jefferson County, CO', 'Adams County, CO']
```

For `80002`, fill in the state and let the person choose the county. The ZIP code alone can't tell you
which county the address is in. For `80203`, fill in both fields because each list has one choice.

If a ZIP code covers several states, use each county's `state` field to show only the counties in the
state the person chooses.

The data has 34 ZIP codes with a state and no county. Use the state if you find one. A lookup can also find
nothing for a valid ZIP code. Check that the ZIP code has five digits, keep the address and let the person
fill in any fields the lookup couldn't fill.

### Find the ZIP code that contains a location

Use `boundaries` to find the ZIP code area that contains a phone's location.
The default load leaves out this 326 MB download. Run this command to include it.

```sh
export ZIPCODEKIT_URL='postgres://user:password@localhost:5432/mydatabase'
npx zipcodekit load --to postgres --include points,states,counties,boundaries
```

The example passes the phone's longitude and latitude to `containing(place)`. It returns a list of ZIP codes
whose areas contain that place. A place on the line between two areas can be in both.
If it's outside every area in the data, the list is empty.

```ts
const areas = await zips.containing({ lon: -104.98, lat: 39.74 });
console.log(areas);
// ['80203']
```

The nearest point is 412 meters away. It's shared by 13 Denver ZIP codes that have no area.

Among ZIP codes with an area, the nearest points are for `80264`, `80290` and `80203`, in that order.
Choosing the nearest point gives you the wrong ZIP code.

### When to write a database query

Write a query to combine ZIP code data with your own tables in one request, or if your app uses a language
other than JavaScript or TypeScript.

Each connector README lists the fields and has tested queries for its database. See
[PostgreSQL][postgres], [MongoDB][mongodb], [MySQL][mysql], [MariaDB][mariadb],
[Elasticsearch][elasticsearch] or [OpenSearch][opensearch].

## Commands

| Command         | What it does                                                                |
| --------------- | --------------------------------------------------------------------------- |
| [`load`](#load) | Makes or updates the tables, downloads the files and loads the data.        |
| [`plan`](#plan) | Prints what `load` would run to make or update the tables. Changes nothing. |

## Usage

Both commands get the address of your database from the environment variable `ZIPCODEKIT_URL`.
There's no other way to give Zipcode Kit the address, so your password stays out of the command's arguments.

```sh
export ZIPCODEKIT_URL='postgres://user:password@localhost:5432/mydatabase'
```

An address can use TLS with `https://` or with `?ssl={}` for MySQL and MariaDB. Node.js refuses the
connection when the server uses a certificate it made itself. This is common on your own computer.

Set `NODE_EXTRA_CA_CERTS` to the file with the certificate of the server's certificate authority.
Set it for both the load command and your app.

You can also run Zipcode Kit without installing either package in your project.

```sh
npx --package zipcodekit@0.5 --package @zipcodekit/postgres@0.5 zipcodekit load --to postgres
```

### load

```sh
npx zipcodekit load --to postgres --include points,states,counties,boundaries
```

The data comes in four parts called `points`, `states`, `counties` and `boundaries`.
Use `--to` to name the connector and `--include` to choose the parts you want, separated by commas.
If you leave out `--include`, you get points, states and counties.

By default, Zipcode Kit puts its PostgreSQL tables in the `zipcodekit` schema. The table for coordinates
is `zipcodekit.points`. In MongoDB, the default collection is `zipcodekit_points`.
In MySQL and MariaDB, the default table is `zipcodekit_points`.
In Elasticsearch and OpenSearch, the default index alias is `zipcodekit-points`.

The other parts follow the same naming pattern. When you upgrade, Zipcode Kit still finds the
data you loaded with the previous version.

Your app keeps reading the old data until the new data is complete. If you stop a load halfway through,
the live data stays as it was. You can run the same load again and get the same data.

PostgreSQL, MySQL, MariaDB, Elasticsearch and OpenSearch switch all parts to the new data in one step.

In MariaDB, searches in the tables being updated wait while Zipcode Kit replaces the rows.
In our test with the default parts and a change to every row, the longest wait was 0.5 seconds.

MongoDB switches collections one after another within milliseconds. During the switch, your app can read
new data from one collection and old data from another.

A query that's running when its collection switches can fail. Your app has to run the failed query again
from the start. The [MongoDB connector README][mongodb] describes the error.

Zipcode Kit refuses a second load while one is running. If a file's checksum doesn't match, Zipcode Kit stops
before loading the file.

#### How to get newer data

Each version of `zipcodekit` loads one year of data. Version `0.5` loads the 2026 data.
Running the same version again loads the same data.

When newer data is available, install the newer versions of `zipcodekit` and your connector.
Then run the same `load` command again. There's no guaranteed schedule for new data.

If your app uses the client, run the new `load` first and update the connector in your app after that.
Apps on version `0.4` of the client keep working with the data that version `0.5` loads. The `0.5` client
refuses to look up points in data that version `0.4` loaded.

### Choose where the data goes

You can choose where to load the data without changing `ZIPCODEKIT_URL`.
Both `load` and `plan` accept these options.

| Option              | What it sets                                               | Databases                                                      |
| ------------------- | ---------------------------------------------------------- | -------------------------------------------------------------- |
| `--database <name>` | The database to use instead of the one in `ZIPCODEKIT_URL` | PostgreSQL, MongoDB, MySQL, MariaDB                            |
| `--schema <name>`   | The schema that holds the tables                           | PostgreSQL                                                     |
| `--tables <names>`  | The table, collection or index alias for each part         | PostgreSQL, MongoDB, MySQL, MariaDB, Elasticsearch, OpenSearch |

In PostgreSQL, MySQL and MariaDB, the database must already exist. MongoDB creates the database if needed.
If you don't name a database in either the address or `--database`, MongoDB uses `zipcodekit`.

Suppose you already have a PostgreSQL database called `maps`. You want the ZIP code coordinates in
`geo.zip_points` and the states in `geo.zip_states`.

```sh
npx zipcodekit load --to postgres --database maps --schema geo \
  --tables points=zip_points,states=zip_states
```

Zipcode Kit creates the `geo` schema if it doesn't exist. With `--schema geo` alone, the points table
would be `geo.zipcodekit_points`. The `zipcodekit_` prefix avoids a conflict with an existing
`geo.points` table.

With `--tables`, you choose the names. Write each pair as `part=name` and separate the pairs with commas.
Each part you leave out keeps its default name. In this example, the counties go into
`geo.zipcodekit_counties`.

As Zipcode Kit loads each part, it prints where the data goes. For example, you'll see
`Loading points into geo.zip_points, 41202 records`.

If `--tables` names a part that `--include` leaves out, the command stops before it changes anything.

Names can contain letters, digits, underscores and hyphens. Start each name with a letter or an underscore.
Elasticsearch and OpenSearch aliases must start with a letter. All letters in an alias must be lowercase.
Names you give with `--tables` can be up to 48 characters long. They can't start with `zipcodekit`.

Neither Elasticsearch nor OpenSearch accepts `--database`. Only PostgreSQL accepts `--schema`.
If the connector refuses an option, the command stops before it changes anything.

If a table already has the name you chose, Zipcode Kit checks whether it created that table for the same part.
If it didn't, the command stops and leaves the table alone.

Use the same options each time you update the data. If you choose new table names, Zipcode Kit creates new
tables and leaves the old ones alone. You can keep two sets of tables in one database this way.

Even when you choose your own names, you'll see names that start with `zipcodekit` alongside your data.
Zipcode Kit keeps a record of what it loaded. It removes the temporary tables it fills during a load.
In Elasticsearch and OpenSearch, the `zipcodekit-lock` index prevents two loads from running at once.

### plan

```sh
npx zipcodekit plan --to postgres
```

The `plan` command takes the same options as `load` for choosing the parts and where they go.
It prints what `load` would run to make or update the tables. If the tables are ready, `plan` prints
`Nothing to do.`

If the database owner makes the changes, you can then load the data without changing the structure.

```sh
npx zipcodekit load --to postgres --data-only
```

With `--data-only`, the load stops if the tables are missing or need an update.
Run `plan` to see what's missing.

## What's in the 2026 ZIP code data

| Part         |             Rows | Download | What you get                                                                 |
| ------------ | ---------------: | -------: | ---------------------------------------------------------------------------- |
| `points`     | more than 41,000 |   0.8 MB | Coordinates, land and water sizes, and tags for each ZIP code.               |
| `states`     | more than 41,000 |   0.5 MB | Each ZIP code has one row per state it covers. Military ZIP codes have none. |
| `counties`   | more than 54,000 |   0.7 MB | One row per county where county data is available for the ZIP code.          |
| `boundaries` |           33,791 |   326 MB | 51,311,681 coordinate pairs trace the ZIP codes that have an area.           |

We loaded all four parts on a Mac with the database on the same machine. The load took 2 to 6 minutes.
Without the boundaries, it took 3 to 9 seconds, depending on the database.

`load` also downloads the Postal Service's list of ZIP codes, a 4.4 MB file, unless you load only `boundaries`.
The Postal Service updates it, so the number of rows can change between loads.

### Points

The `points` record for `80203` gives you a location and the size of the whole ZIP code area.

```json
{
  "zip": "80203",
  "lon": -104.982764,
  "lat": 39.731419,
  "landM2": 2830222,
  "waterM2": 0,
  "tags": ["standard"]
}
```

In all four parts, `zip` is the five-digit ZIP code. In `points`, `lon` is the longitude and `lat` is the
latitude. Most map queries take longitude first.

The `landM2` and `waterM2` fields give the areas of land and water in square meters.
PostgreSQL, MySQL and MariaDB call these columns `land_m2` and `water_m2`.

ZIP codes without an area still have a location in `points`. Both `landM2` and `waterM2` are 0 for these ZIP
codes. Their locations are less exact than points for ZIP codes with an area.

Half the ZIP code areas have more than 90 square kilometers of land. The largest, `99557` in Alaska,
has 35,431 square kilometers of land.

Every record in `points` has `tags`, a list of text. The `find()` and `near()` methods return that list.

| Tag                   | Where mail goes                                                                                                           |        ZIP codes |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------- | ---------------: |
| `standard`            | Homes and businesses on streets.                                                                                          | more than 30,000 |
| `po-box`              | PO boxes, the mailboxes people rent at a post office.                                                                     |  more than 9,000 |
| `single-organization` | One organization, such as a company, university or government office.                                                     |  more than 1,900 |
| `military`            | US military or diplomatic addresses. A second tag is `apo` for Army and Air Force, `fpo` for Navy or `dpo` for embassies. |    more than 500 |

The tags are the types on the Postal Service's own list. A few hundred ZIP codes in the data aren't on that list. They
are `po-box` when addresses there show it, and `standard` otherwise.

The point of a military ZIP code is the US post office that its mail goes through, not the base or embassy.
So `near()` can return military ZIP codes close to those post offices, in Jersey City, Miami and Richmond, California.
To leave them out, skip the results whose `tags` include `military`.

### States

The `states` record for `80203` identifies Colorado. This example omits the land and water areas.

```json
{ "zip": "80203", "state": "CO", "fips": "08", "name": "Colorado" }
```

The `state` field holds the two letters used in a mailing address. The government uses numeric codes
called FIPS codes to identify states and counties. The `fips` field holds the state's FIPS code.
The `name` field holds the state's full name.

In `states`, the land and water areas cover only the part of the ZIP code in that state.
There are 137 ZIP codes in more than one state. A single ZIP code can cover up to three states.

### Counties

The `counties` records for `80002` show how much land lies in each county. These rows omit the water areas.

```json
[
  {
    "zip": "80002",
    "county": "08059",
    "name": "Jefferson County",
    "state": "CO",
    "landM2": 16086133
  },
  {
    "zip": "80002",
    "county": "08001",
    "name": "Adams County",
    "state": "CO",
    "landM2": 739004
  }
]
```

The `county` field holds the county's five-digit FIPS code. The first two digits are the
state's `fips` code. The `name` field holds the county name. The `state` field holds the state's two letters.

In `counties`, the land and water areas cover only the part of the ZIP code in that county.
Sort by `landM2` from largest to smallest to show the county with the most land first.

There are more than 10,000 ZIP codes in more than one county. A single ZIP code can cover up to six counties.

### Boundaries

The `boundary` field holds the shape of the ZIP code area. The table describes the shape for `80203`.

| `zip`   | `boundary`                                         |
| ------- | -------------------------------------------------- |
| `80203` | 283 points trace the outline of the ZIP code area. |

## Where the data comes from and which ZIP codes are missing

The US Postal Service doesn't publish ZIP code boundaries. The US Census Bureau draws ZIP Code Tabulation
Areas, or ZCTAs, to show roughly where ZIP codes apply.

Zipcode Kit has more than 41,000 ZIP codes, including every one on the Postal Service's list. Of those, 33,791 have an
area. ZIP codes without an area have a record in `points`, and in `states` unless they are military. Besides the
military ones, 26 ZIP codes in Connecticut and 8 in Palau, the Marshall Islands and the Federated States of
Micronesia have no county record. The `boundaries` part has records only for ZIP codes with an area.

GeoNames, a free geographic database, supplies locations for ZIP codes without an area. Those locations are
less exact than points for ZIP codes with an area. Many ZIP codes share a single point for a city. In
Washington DC, 136 ZIP codes share one point. In Denver, 13 ZIP codes share one point.

The White House uses `20500`. The `find('20500')` call returns longitude -77.0355, latitude 38.8946,
and the tag `standard`. Both `landM2` and `waterM2` are 0. The state is DC and the county is District of Columbia.

When you run `load`, your computer downloads the
[ZIP Locale Detail](https://postalpro.usps.com/ZIP_Locale_Detail) from the US Postal Service. It has the type of each ZIP
code and the post office that handles its mail. Zipcode Kit doesn't republish the list. The
[Postal Service's terms of use](https://about.usps.com/who/legal/terms-of-use.htm) apply to your use of it.
If the list isn't available, the load stops and your database keeps its old data.

A ZIP code that only that list has, such as a military one, gets the point of its post office's ZIP code. The ones that
aren't military also get its state and counties.

Some ZIP codes in the data may no longer be in use, and new ones can be missing. A failed lookup doesn't prove that a
ZIP code is wrong. Let people enter their address even if the lookup fails.

The data covers all 50 states, Washington DC, Puerto Rico, the US Virgin Islands, Guam, American Samoa
and the Northern Mariana Islands.

The data also covers Palau, the Marshall Islands and the Federated States of Micronesia. These countries use
US ZIP codes. They appear in `states` as `PW`, `MH` and `FM`, in that order. Their eight ZIP codes have no
county records.

Zipcode Kit doesn't include city names or street addresses. It can't turn a street address into coordinates.

The Census Bureau's 2026 Gazetteer files and TIGER/Line boundaries supply the points, sizes and outlines for
ZIP codes with an area. The Census Bureau's files that match ZIP code areas to states and counties are
from 2020. The published `manifest.json` lists the source of each field, except what comes from the Postal Service.

Census Bureau and IRS data are in the public domain. GeoNames data uses the
[Creative Commons Attribution 4.0 license](https://creativecommons.org/licenses/by/4.0/). The required credit
is GeoNames, https://www.geonames.org. Include that credit if you republish the data.

Zipcode Kit uses Connecticut's former counties in its county records.

Our public [GitHub workflow](https://github.com/BlueRival/zipcodekit/actions/workflows/data.yml)
builds and signs the files. It publishes them in a
[GitHub release](https://github.com/BlueRival/zipcodekit/releases/tag/data-2026.3).
Zipcode Kit checks each of them against its published checksum before loading it.

## Writing a connector for another database

If you use another database, you can write a connector that implements the `Connector` interface.

Zipcode Kit passes the database address and a `Destination` to `connect`. The `Destination` tells your
connector where to put the data. If your database doesn't support a requested option, your connector must
refuse it with `not_supported` before making any changes.

The `zipcodekit` package exports the types `Connect`, `Connector`, `Destination`, `Tables`, `Load`, `Dataset`,
`Batch`, `Part` and the record types. It also exports the constants `PARTS` and `TAGS` and the class `ConnectorError`.

Each record of `points` has `tags`, a list with one or two tags. Store it with the ZIP code and keep its order.

The `zipcodekit/test-kit` package entry exports `connectorTests`, the tests your connector must pass. For a
connector to a real database, use `databaseTests` instead. It holds the same tests and more: the tables of
other programs, other destinations, refused logins, interrupted loads, and names with any character. Test in
your own files only what no other database has.

## Versions and Support

| Version | Branch | What to expect                                      |
| ------- | ------ | --------------------------------------------------- |
| `0.x`   | `main` | A minor release may change how you use Zipcode Kit. |

## Contribute

[CONTRIBUTING.md](https://github.com/BlueRival/zipcodekit/blob/main/CONTRIBUTING.md) covers how to build
and test Zipcode Kit, how to open a pull request, who may merge it and how we release a change.

## Security

Report a vulnerability privately as described in
[SECURITY.md](https://github.com/BlueRival/zipcodekit/blob/main/SECURITY.md).

## License

Apache License 2.0. If you need a different license, write to oss@bluerival.com and we will discuss the details.

See [LICENSE](https://github.com/BlueRival/zipcodekit/blob/main/LICENSE) and [NOTICE](https://github.com/BlueRival/zipcodekit/blob/main/NOTICE). Versions up to 0.4.8 keep the MIT license they were released under.

The US Census Bureau and IRS data are in the public domain. GeoNames data uses the
[Creative Commons Attribution 4.0 license](https://creativecommons.org/licenses/by/4.0/). The required credit
is GeoNames, https://www.geonames.org. Include that credit if you republish the data.
