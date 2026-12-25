## Find Nearby ZIP Codes in PostgreSQL

You'll load one point per ZIP code and use PostGIS to find ZIP codes within 50 kilometers of a location. You'll need PostgreSQL with PostGIS and Node.js 22 or newer.

### Install Zipcode Kit and preview the table changes

Install `zipcodekit` and the PostgreSQL connector. The JavaScript example uses `pg` to connect to your database.

Set `ZIPCODEKIT_URL` to your PostgreSQL address. The `plan` command shows what Zipcode Kit would do for a default load. It leaves your database unchanged.

```shell Preview the PostgreSQL changes
npm install zipcodekit @zipcodekit/postgres
npm install pg

export ZIPCODEKIT_URL='postgres://user:password@localhost:5432/mydatabase'
npx zipcodekit plan --to postgres
```

### Load just the points

The default load includes states and counties. For a distance search, PostGIS only needs the coordinates. Use `--include points` to load just the 33,791 ZIP code locations into `zipcodekit.points`.

```shell Load the points into PostgreSQL
npx zipcodekit load --to postgres --include points
```

### Search within 50 kilometers

Run the JavaScript example in the shell where you set `ZIPCODEKIT_URL`. To search around your own location, change `longitude` and `latitude`. The radius is in meters, so 50,000 gives you 50 kilometers.

PostGIS measures the distance from your location to each ZIP code's point. The query returns the ZIP codes in order of distance, nearest first.

```javascript Find nearby ZIP codes with PostGIS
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
