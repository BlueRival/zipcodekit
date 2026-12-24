## Load US ZIP codes into PostgreSQL and find the ones near a point

You'll need Node.js 26 or newer and PostgreSQL with PostGIS.

### Check the changes to your database

Use your own database address in `ZIPCODEKIT_URL`. The `plan` command prints what Zipcode Kit would run to make or update the tables. It changes nothing. We'll use `pg` for the JavaScript query.

```shell Example of plan
npm install zipcodekit @zipcodekit/postgres
npm install pg

export ZIPCODEKIT_URL='postgres://user:password@localhost:5432/mydatabase'
npx zipcodekit plan --to postgres
```

### Load the ZIP code locations

A search by distance only needs the location of each ZIP code. With `--include` you can load just the points and leave the states, counties and boundaries out.

```shell Example of load
npx zipcodekit load --to postgres --include points
```

### Find ZIP codes within 50 kilometers of a point

PostGIS measures the distance to each ZIP code's point. Give the query the longitude first, then the latitude, then the distance in meters. You'll get the nearest ZIP codes first.

```javascript Example of a search by distance
import { Client } from 'pg';

const longitude = -104.98;
const latitude = 39.98;
const radiusMeters = 50_000;

const client = new Client({ connectionString: process.env.ZIPCODEKIT_URL });
await client.connect();

try {
  const { rows } = await client.query(
    `SELECT zip
     FROM zipcodekit.points
     WHERE ST_DWithin(point, ST_MakePoint($1, $2)::geography, $3)
     ORDER BY point <-> ST_MakePoint($1, $2)::geography`,
    [longitude, latitude, radiusMeters],
  );

  console.log(rows);
} finally {
  await client.end();
}
```
