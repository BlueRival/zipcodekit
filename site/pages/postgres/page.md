## Look up a county by ZIP code

When someone enters a ZIP code on your form, call `counties()` to look it up. If you get one county, fill it in. If you get more than one, let the person choose. The county records are in `zipcodekit.counties` by default.

If you're new to ZIP codes, read [how US ZIP codes work](/oss/zipcodekit/zip-codes).

The US Census Bureau's 2026 ZIP code data includes 10,186 ZIP codes that cross county lines. The state and county records come from 2020.

## Install Zipcode Kit and load the tables

You'll need Node.js 22 or newer. PostGIS must be installed on your PostgreSQL server. If the extension isn't enabled in your database yet, the load command enables it, so your database user needs permission to do that.

Install `zipcodekit` and `@zipcodekit/postgres`. Set `ZIPCODEKIT_URL` to your database address so the password stays out of the load command. The `--to postgres` option selects the PostgreSQL connector.

```shell Example of a load
npm install zipcodekit @zipcodekit/postgres
export ZIPCODEKIT_URL='postgres://user:password@localhost:5432/mydatabase'
npx zipcodekit load --to postgres
```

A machine that only runs your Node.js app needs only `@zipcodekit/postgres`.

By default, Zipcode Kit puts its tables in the `zipcodekit` schema, a group of tables. The `points` table has the coordinates for each ZIP code. The `states` and `counties` tables list every state and county each ZIP code covers.

During an update, your app reads the old rows until the new data is ready. PostgreSQL then updates the rows in one transaction. The tables stay in place, so your views and foreign keys keep working.

## Choose the database, schema and table names

Use `--database` to choose an existing database such as `maps` without changing `ZIPCODEKIT_URL`. Use `--schema` to choose the schema. Zipcode Kit creates the schema if needed.

In the `geo` schema, Zipcode Kit calls the points table `geo.zipcodekit_points` by default. Use `--tables` to give the table a shorter name.

```shell Load ZIP code coordinates into geo.zip_points
npx zipcodekit load --to postgres --database maps --schema geo \
  --tables points=zip_points,states=zip_states
```

The states go into `geo.zip_states`. The counties keep their default name, `geo.zipcodekit_counties`. Use the same options with `plan` to preview the changes. Use them again with `load` to update the same tables.

If you used the `maps` example, pass `database: 'maps'`, `schema: 'geo'` and `tables: { points: 'zip_points', states: 'zip_states' }` to `openClient()`.

## Find ZIP codes within 5 kilometers

Run this example in the shell where you set `ZIPCODEKIT_URL`. It finds ZIP code points within 5 kilometers of longitude -104.98 and latitude 39.74, nearest first.

```javascript Example of a search near a point
import { openClient } from '@zipcodekit/postgres';

const zips = await openClient({ url: process.env.ZIPCODEKIT_URL });

try {
  const nearby = await zips.near({ lon: -104.98, lat: 39.74 }, 5);
  console.log(nearby.map(({ zip }) => zip));
} finally {
  await zips.close();
}
```

## Which ZIP code contains a point?

The nearest point can belong to a neighboring ZIP code. To find the area that contains your coordinates, use the US Census Bureau's estimates of ZIP code boundaries.

Add `--include points,states,counties,boundaries` to your load command. Zipcode Kit downloads the 326 MB boundary file. The default table is `zipcodekit.boundaries`. With `--schema geo`, the shapes go into `geo.zipcodekit_boundaries`.

Inside the `try` block above, call `await zips.containing({ lon: -104.98, lat: 39.74 })` to find the ZIP code area that contains the point.

The [PostgreSQL connector README](https://github.com/BlueRival/zipcodekit-postgres-connector/blob/main/README.md) has query examples and lists the columns in each table.
