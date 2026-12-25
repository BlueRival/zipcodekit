## US ZIP codes in PostgreSQL

With Zipcode Kit, you can look up a US ZIP code in your own PostgreSQL database. You get its longitude and latitude and every state and county it covers.

The next time you load the data, your app keeps reading the old data until the new data is ready. Then all the tables switch to the new data in one transaction. Your views and foreign keys keep working.

## How to load ZIP codes into PostgreSQL

You need Node.js 22 or newer and PostgreSQL with PostGIS. Replace the database address in the example with your own.

```shell Example of a load
npm install zipcodekit @zipcodekit/postgres
export ZIPCODEKIT_URL='postgres://user:password@localhost:5432/mydatabase'
npx zipcodekit load --to postgres
```

Zipcode Kit creates the `zipcodekit` schema and loads the points, states and counties into it.

## Find ZIP codes near a point

The PostgreSQL connector comes with the `pg` driver. This program uses the same database address you set for the load. It prints the ZIP codes within 5,000 meters of the point, nearest first.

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

## Which ZIP code contains the point?

A search for nearby ZIP codes needs only the points. To find which ZIP code contains the point, you need the shape of each ZIP code area.

The boundaries are a 326 MB download. To load all four parts, add `--include points,states,counties,boundaries` to the load command.

[The other three queries and every field in each table](https://github.com/BlueRival/zipcodekit-postgres-connector/blob/main/README.md)
