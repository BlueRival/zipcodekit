## One ZIP code interface for all six databases {#same}

All six Zipcode Kit packages for Node.js have the same ZIP code methods, arguments, records, result order and errors.

Before each release, every package runs the same set of tests against its own real database.

Very close to a boundary, `containing()` can give a different answer because databases draw the GPS line between two corners differently. The difference comes from how each database calculates GPS boundaries, not from a difference in Zipcode Kit's code.

See the [app client reference](/oss/zipcodekit/client) for the full interface. The setup requirements below depend on your database. All six packages require Node.js 22 or newer.

<div class="zipcodekit-choice">

<div data-database="elasticsearch" id="elasticsearch">
<p class="zipcodekit-name">Elasticsearch</p>

Use Elasticsearch 9. Put the user name and password in the database address.

</div>

<div data-database="mariadb" id="mariadb">
<p class="zipcodekit-name">MariaDB</p>

Use MariaDB 10.11 or newer. Start the address with `mysql://` because the package uses the `mysql2` driver. End the address with `?ssl={}` to encrypt the connection and check the server's certificate.

</div>

<div data-database="mongodb" id="mongodb">
<p class="zipcodekit-name">MongoDB</p>

If you run Node.js 22, the MongoDB driver requires 22.24 or newer. If the address names no database, Zipcode Kit uses `zipcodekit`.

</div>

<div data-database="mysql" id="mysql">
<p class="zipcodekit-name">MySQL</p>

Use MySQL 8.0.26 or newer. End the address with `?ssl={}` to encrypt the connection and check the server's certificate.

</div>

<div data-database="opensearch" id="opensearch">
<p class="zipcodekit-name">OpenSearch</p>

Use OpenSearch 3, or version 2.19 or later in the 2.x series. Put the user name and password in the database address.

</div>

<div data-database="postgres" id="postgres">
<p class="zipcodekit-name">PostgreSQL</p>

Install PostGIS on the PostgreSQL server. The load enables it in the database if needed, so the database user running that load needs permission to enable the extension.

</div>

</div>

## Load ZIP codes into your database {#load}

On the machine that loads the data, install `zipcodekit` and the package for your database. A machine that only runs your app needs just the database package.

Set `ZIPCODEKIT_URL` to the database address so the load command itself contains no password.

Node.js refuses a TLS connection when the server uses a certificate it made itself. This is common on your own computer. The examples use TLS with `https://` or with `?ssl={}` for MySQL and MariaDB.

Set `NODE_EXTRA_CA_CERTS` to the file with the certificate of the server's certificate authority. Set it for both the load command and your app.

Zipcode Kit sets up the tables, collections or indexes your database needs. Then it downloads the data files from GitHub. It checks each file against its published checksum. If the checksum matches, Zipcode Kit loads the file.

The ZIP code types come straight from the US Postal Service, without a stop at GitHub.

<div class="zipcodekit-choice">

<div data-database="elasticsearch">
<p class="zipcodekit-name">Elasticsearch</p>

```shell Load ZIP codes into Elasticsearch
npm install zipcodekit @zipcodekit/elasticsearch
export ZIPCODEKIT_URL='https://user:password@localhost:9200'
npx zipcodekit load --to elasticsearch
```

</div>

<div data-database="mariadb">
<p class="zipcodekit-name">MariaDB</p>

```shell Load ZIP codes into MariaDB
npm install zipcodekit @zipcodekit/mariadb
export ZIPCODEKIT_URL='mysql://user:password@localhost:3306/mydatabase?ssl={}'
npx zipcodekit load --to mariadb
```

</div>

<div data-database="mongodb">
<p class="zipcodekit-name">MongoDB</p>

```shell Load ZIP codes into MongoDB
npm install zipcodekit @zipcodekit/mongodb
export ZIPCODEKIT_URL='mongodb://user:password@localhost:27017/mydatabase'
npx zipcodekit load --to mongodb
```

</div>

<div data-database="mysql">
<p class="zipcodekit-name">MySQL</p>

```shell Load ZIP codes into MySQL
npm install zipcodekit @zipcodekit/mysql
export ZIPCODEKIT_URL='mysql://user:password@localhost:3306/mydatabase?ssl={}'
npx zipcodekit load --to mysql
```

</div>

<div data-database="opensearch">
<p class="zipcodekit-name">OpenSearch</p>

```shell Load ZIP codes into OpenSearch
npm install zipcodekit @zipcodekit/opensearch
export ZIPCODEKIT_URL='https://user:password@localhost:9200'
npx zipcodekit load --to opensearch
```

</div>

<div data-database="postgres">
<p class="zipcodekit-name">PostgreSQL</p>

```shell Load ZIP codes into PostgreSQL
npm install zipcodekit @zipcodekit/postgres
export ZIPCODEKIT_URL='postgres://user:password@localhost:5432/mydatabase'
npx zipcodekit load --to postgres
```

</div>

</div>

The default load includes `points`, `states` and `counties`. If you are new to US postal codes, start with the [guide to US ZIP codes](/oss/zipcodekit/zip-codes).

To see what a load would change before you run it, use `plan` in place of `load`. It leaves the database unchanged.

## Connect from your app {#connect}

Give the app's database user read access to the ZIP code data.

<div class="zipcodekit-choice">

<div data-database="elasticsearch">
<p class="zipcodekit-name">Elasticsearch</p>

```javascript Connect to Elasticsearch
import { connect } from '@zipcodekit/elasticsearch';

const url = 'https://user:password@localhost:9200';
const zips = await connect({ url });
```

</div>

<div data-database="mariadb">
<p class="zipcodekit-name">MariaDB</p>

```javascript Connect to MariaDB
import { connect } from '@zipcodekit/mariadb';

const url = 'mysql://user:password@localhost:3306/mydatabase?ssl={}';
const zips = await connect({ url });
```

</div>

<div data-database="mongodb">
<p class="zipcodekit-name">MongoDB</p>

```javascript Connect to MongoDB
import { connect } from '@zipcodekit/mongodb';

const url = 'mongodb://user:password@localhost:27017/mydatabase';
const zips = await connect({ url });
```

</div>

<div data-database="mysql">
<p class="zipcodekit-name">MySQL</p>

```javascript Connect to MySQL
import { connect } from '@zipcodekit/mysql';

const url = 'mysql://user:password@localhost:3306/mydatabase?ssl={}';
const zips = await connect({ url });
```

</div>

<div data-database="opensearch">
<p class="zipcodekit-name">OpenSearch</p>

```javascript Connect to OpenSearch
import { connect } from '@zipcodekit/opensearch';

const url = 'https://user:password@localhost:9200';
const zips = await connect({ url });
```

</div>

<div data-database="postgres">
<p class="zipcodekit-name">PostgreSQL</p>

```javascript Connect to PostgreSQL
import { connect } from '@zipcodekit/postgres';

const url = 'postgres://user:password@localhost:5432/mydatabase';
const zips = await connect({ url });
```

</div>

</div>

Use the same lookup code below for any of the six databases. To switch databases, change the package name in the import and the database address above.

```javascript Find nearby ZIP codes, in every database
try {
  const nearby = await zips.near({ lon: -104.98, lat: 39.74 }, 5);
  console.log(nearby.length);
  // 33
} finally {
  await zips.close();
}
```

The example prints how many ZIP code points are within 5 kilometers of longitude -104.98 and latitude 39.74. It counts ZIP codes with and without an area.

## Choose where the data goes {#names}

If the default names don't suit your database, use `--tables` to name the tables, collections or index aliases for the load. Pass those same names to `connect()` through `tables`.

<div class="zipcodekit-choice">

<div data-database="elasticsearch">
<p class="zipcodekit-name">Elasticsearch</p>

The default index aliases, the names your app searches, are `zipcodekit-points`, `zipcodekit-states`, `zipcodekit-counties` and `zipcodekit-boundaries`. There is no `--database` option.

The command gives `points` and `states` shorter aliases. Each custom alias starts with a lowercase letter and can contain lowercase letters, digits, underscores and hyphens. The limit is 48 characters, and the `zipcodekit` prefix is reserved.

```shell Load with your own names in Elasticsearch
npx zipcodekit load --to elasticsearch \
  --tables points=zip-points,states=zip-states
```

```javascript Connect with the same names in Elasticsearch
const zips = await connect({
  url,
  tables: { points: 'zip-points', states: 'zip-states' },
});
```

</div>

<div data-database="mariadb">
<p class="zipcodekit-name">MariaDB</p>

The default tables are `zipcodekit_points`, `zipcodekit_states`, `zipcodekit_counties` and `zipcodekit_boundaries`. `--database maps` puts the data in the existing `maps` database, and `--tables` renames the points and states tables.

```shell Load with your own names in MariaDB
npx zipcodekit load --to mariadb --database maps \
  --tables points=zip_points,states=zip_states
```

```javascript Connect with the same names in MariaDB
const zips = await connect({
  url,
  database: 'maps',
  tables: { points: 'zip_points', states: 'zip_states' },
});
```

</div>

<div data-database="mongodb">
<p class="zipcodekit-name">MongoDB</p>

The default collections are `zipcodekit_points`, `zipcodekit_states`, `zipcodekit_counties` and `zipcodekit_boundaries`. `--database maps` uses the `maps` database and creates it if needed. `--tables` renames the points and states collections.

```shell Load with your own names in MongoDB
npx zipcodekit load --to mongodb --database maps \
  --tables points=zip_points,states=zip_states
```

```javascript Connect with the same names in MongoDB
const zips = await connect({
  url,
  database: 'maps',
  tables: { points: 'zip_points', states: 'zip_states' },
});
```

</div>

<div data-database="mysql">
<p class="zipcodekit-name">MySQL</p>

The default tables are `zipcodekit_points`, `zipcodekit_states`, `zipcodekit_counties` and `zipcodekit_boundaries`. `--database maps` puts the data in the existing `maps` database, and `--tables` renames the points and states tables.

```shell Load with your own names in MySQL
npx zipcodekit load --to mysql --database maps \
  --tables points=zip_points,states=zip_states
```

```javascript Connect with the same names in MySQL
const zips = await connect({
  url,
  database: 'maps',
  tables: { points: 'zip_points', states: 'zip_states' },
});
```

</div>

<div data-database="opensearch">
<p class="zipcodekit-name">OpenSearch</p>

The default index aliases, the names your app searches, are `zipcodekit-points`, `zipcodekit-states`, `zipcodekit-counties` and `zipcodekit-boundaries`. There is no `--database` option.

The command gives `points` and `states` shorter aliases. Each custom alias starts with a lowercase letter and can contain lowercase letters, digits, underscores and hyphens. The limit is 48 characters, and the `zipcodekit` prefix is reserved.

```shell Load with your own names in OpenSearch
npx zipcodekit load --to opensearch \
  --tables points=zip-points,states=zip-states
```

```javascript Connect with the same names in OpenSearch
const zips = await connect({
  url,
  tables: { points: 'zip-points', states: 'zip-states' },
});
```

</div>

<div data-database="postgres">
<p class="zipcodekit-name">PostgreSQL</p>

By default, the `zipcodekit` schema, a group of tables, holds `points`, `states`, `counties` and `boundaries` when loaded.

`--database maps` uses the existing `maps` database. Only PostgreSQL supports `--schema`, and the load creates the named schema if it's missing.

In a schema you name, the default table names start with `zipcodekit_`, as in `geo.zipcodekit_counties`. The command uses the `geo` schema and sets custom names for the points and states tables.

```shell Load with your own names in PostgreSQL
npx zipcodekit load --to postgres --database maps --schema geo \
  --tables points=zip_points,states=zip_states
```

```javascript Connect with the same names in PostgreSQL
const zips = await connect({
  url,
  database: 'maps',
  schema: 'geo',
  tables: { points: 'zip_points', states: 'zip_states' },
});
```

</div>

</div>

Use the same options for `plan` and every later load. If you load under new names, the old tables, collections or aliases stay as they are.

## Update ZIP codes while your app runs {#updates}

When you need fresh data in a running app, run the load again to update it in place. The app reads the old data until the new data is ready.

If you stop a load early, run the same command again.

<div class="zipcodekit-choice">

<div data-database="elasticsearch">
<p class="zipcodekit-name">Elasticsearch</p>

All index aliases switch at once. The old indexes stay until the next load starts, so searches still reading them can finish.

</div>

<div data-database="mariadb">
<p class="zipcodekit-name">MariaDB</p>

All tables change in one transaction, and views and foreign keys keep working. Searches wait while the load writes changed rows.

In our laptop tests, the longest wait was less than 0.01 seconds when nothing changed, 0.5 seconds when every row in the default tables changed, and 7.5 seconds when every boundary changed.

</div>

<div data-database="mongodb">
<p class="zipcodekit-name">MongoDB</p>

Collections switch one at a time, so an app can briefly read new points and old counties. A load removes indexes you added to the collections.

The app client retries a lookup if a switch interrupts it. If a switch interrupts a query you wrote, the query can fail and you must run it again.

</div>

<div data-database="mysql">
<p class="zipcodekit-name">MySQL</p>

All tables change in one transaction. Views and foreign keys keep working.

</div>

<div data-database="opensearch">
<p class="zipcodekit-name">OpenSearch</p>

All index aliases switch at once. The old indexes stay until the next load starts, so searches still reading them can finish.

</div>

<div data-database="postgres">
<p class="zipcodekit-name">PostgreSQL</p>

All tables change in one transaction. Views and foreign keys keep working.

</div>

</div>

## Find the ZIP code area that contains a place {#boundaries}

The nearest ZIP code point can belong to a neighboring ZIP code. Use `--include points,states,counties,boundaries` to load the fourth part, `boundaries`, a 326 MB download. The outlines are estimates from the US Census Bureau.

Once the outlines are loaded, call `containing()` with the longitude and latitude of the place.

## When you need a database query {#queries}

If you need to combine ZIP code data with your own tables in one request, or your app uses a language other than JavaScript or TypeScript, write a query for your database. The queries differ across databases.

<div class="zipcodekit-choice">

<div data-database="elasticsearch">
<p class="zipcodekit-name">Elasticsearch</p>

The [Elasticsearch package README](https://github.com/BlueRival/zipcodekit-elasticsearch-connector/blob/main/README.md) has query examples and lists every index.

Get [`@zipcodekit/elasticsearch` on npm](https://www.npmjs.com/package/@zipcodekit/elasticsearch).

</div>

<div data-database="mariadb">
<p class="zipcodekit-name">MariaDB</p>

The [MariaDB package README](https://github.com/BlueRival/zipcodekit-mariadb-connector/blob/main/README.md) has query examples and lists every table. The package is [`@zipcodekit/mariadb` on npm](https://www.npmjs.com/package/@zipcodekit/mariadb).

</div>

<div data-database="mongodb">
<p class="zipcodekit-name">MongoDB</p>

The [MongoDB package README](https://github.com/BlueRival/zipcodekit-mongodb-connector/blob/main/README.md) has query examples and lists every collection. The package is [`@zipcodekit/mongodb` on npm](https://www.npmjs.com/package/@zipcodekit/mongodb).

</div>

<div data-database="mysql">
<p class="zipcodekit-name">MySQL</p>

The [MySQL package README](https://github.com/BlueRival/zipcodekit-mysql-connector/blob/main/README.md) has query examples and lists every table. The package is [`@zipcodekit/mysql` on npm](https://www.npmjs.com/package/@zipcodekit/mysql).

</div>

<div data-database="opensearch">
<p class="zipcodekit-name">OpenSearch</p>

The [OpenSearch package README](https://github.com/BlueRival/zipcodekit-opensearch-connector/blob/main/README.md) has query examples and lists every index. The package is [`@zipcodekit/opensearch` on npm](https://www.npmjs.com/package/@zipcodekit/opensearch).

</div>

<div data-database="postgres">
<p class="zipcodekit-name">PostgreSQL</p>

The [PostgreSQL package README](https://github.com/BlueRival/zipcodekit-postgres-connector/blob/main/README.md) has query examples and lists every table. The package is [`@zipcodekit/postgres` on npm](https://www.npmjs.com/package/@zipcodekit/postgres).

</div>

</div>
