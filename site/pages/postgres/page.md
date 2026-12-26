## Look up a county by ZIP code

When someone enters a ZIP code on your form, look up the ZIP code in `zipcodekit.counties`. If the query returns one row, you can fill in the county. If you get more than one, you can let the person choose.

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

By default, Zipcode Kit puts its tables in the `zipcodekit` schema. The `points` table has the coordinates for each ZIP code. The `states` and `counties` tables list every state and county each ZIP code covers.

During an update, your app reads the old rows until the new data is ready. PostgreSQL then updates the rows in one transaction. The tables stay in place, so your views and foreign keys keep working.

## Choose the database, schema and table names

Use `--database` to choose an existing database such as `maps` without changing `ZIPCODEKIT_URL`. Use `--schema` to choose the schema. Zipcode Kit creates the schema if needed.

In the `geo` schema, Zipcode Kit calls the points table `geo.zipcodekit_points` by default. Use `--tables` to give the table a shorter name.

```shell Load ZIP code coordinates into geo.zip_points
npx zipcodekit load --to postgres --database maps --schema geo \
  --tables points=zip_points,states=zip_states
```

The states go into `geo.zip_states`. The counties keep their default name, `geo.zipcodekit_counties`. Use the same options with `plan` to preview the changes. Use them again with `load` to update the same tables.

## Find ZIP codes within 5 kilometers

The example uses the default table names and the `pg` driver that comes with the connector. If you loaded the data into `maps`, set `ZIPCODEKIT_URL` to the address of `maps` and replace `zipcodekit.points` with `geo.zip_points`.

PostGIS uses `ST_DWithin` to find ZIP code points within 5,000 meters of your coordinates. The `<->` operator lets you sort the results by distance so the closest ZIP code comes first.

```javascript Example of a search near a point
import { Client } from 'pg';

const client = new Client({ connectionString: process.env.ZIPCODEKIT_URL });
const longitude = -104.98;
const latitude = 39.74;
const radiusMeters = 5000;

try {
  await client.connect();
  const { rows } = await client.query(
    `SELECT zip
     FROM zipcodekit.points
     WHERE ST_DWithin(point, ST_MakePoint($1, $2)::geography, $3)
     ORDER BY point <-> ST_MakePoint($1, $2)::geography`,
    [longitude, latitude, radiusMeters],
  );
  for (const { zip } of rows) console.log(zip);
} finally {
  await client.end();
}
```

## Which ZIP code contains a point?

The nearest point can belong to a neighboring ZIP code. To find the area that contains your coordinates, use the US Census Bureau's estimates of ZIP code boundaries.

Add `--include points,states,counties,boundaries` to your load command. Zipcode Kit downloads the 326 MB boundary file. The default table is `zipcodekit.boundaries`. With `--schema geo`, the shapes go into `geo.zipcodekit_boundaries`.

Use `ST_Covers` to find the area that contains your point. The [PostgreSQL connector README](https://github.com/BlueRival/zipcodekit-postgres-connector/blob/main/README.md) has the full query and the columns in each table.
