## Look up a county by ZIP code

When someone enters a ZIP code on your form, look up the ZIP code in `zipcodekit.counties`. If the query returns one row, you can fill in the county. If you get more than one, you can let the person choose.

The US Census Bureau's 2026 ZIP code data includes 10,186 ZIP codes that cross county lines. The state and county records come from 2020.

## Install Zipcode Kit and load the tables

You'll need Node.js 22 or newer. PostGIS must be installed on your PostgreSQL server. If the extension isn't enabled in your database yet, the load command enables it, so your database user needs permission to do that.

Install `zipcodekit` and `@zipcodekit/postgres`. Set `ZIPCODEKIT_URL` to your database address so the password stays out of the load command. The `--to postgres` option selects the PostgreSQL connector.

```shell Example of a load
npm install zipcodekit @zipcodekit/postgres
export ZIPCODEKIT_URL='postgres://user:password@localhost:5432/mydatabase'
npx zipcodekit load --to postgres
```

Zipcode Kit puts its tables in the `zipcodekit` schema. By default, you get the coordinates for each ZIP code in `points`. The `states` and `counties` tables list every state and county each ZIP code covers.

During an update, your app reads the old rows until the new data is ready. PostgreSQL then updates the rows in one transaction. The tables stay in place, so your views and foreign keys keep working.

## Find ZIP codes within 5 kilometers

Run this example with the same `ZIPCODEKIT_URL` you used for the load. The connector includes the `pg` driver.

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

Run the load command with `--include points,states,counties,boundaries`. Zipcode Kit downloads the 326 MB boundary file and loads the shapes into `zipcodekit.boundaries`.

Use `ST_Covers` to find the area that contains your point. The [PostgreSQL connector README](https://github.com/BlueRival/zipcodekit-postgres-connector/blob/main/README.md) has the full query and the columns in each table.
