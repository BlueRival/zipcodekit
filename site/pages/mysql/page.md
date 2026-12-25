## Look up the counties for a ZIP code

If you want to fill in the county on a delivery form, look up the customer's ZIP code in `zipcodekit_counties`. You may get more than one row. Of the 33,791 ZIP codes in the Census Bureau's 2026 data, 10,186 cross county lines.

Zipcode Kit gives you a row for each county so you can let the customer choose. The state and county records come from 2020.

## Install Zipcode Kit and load the tables

You'll need MySQL 8.0.26 or later and Node.js 22 or later. Zipcode Kit doesn't support MariaDB.

Install `zipcodekit` and `@zipcodekit/mysql`. Set `ZIPCODEKIT_URL` to your MySQL address. Keep `?ssl={}` at the end of the address so the driver encrypts the connection and checks the server's certificate.

```shell Example of a load
npm install zipcodekit @zipcodekit/mysql
export ZIPCODEKIT_URL='mysql://user:password@localhost:3306/mydatabase?ssl={}'
npx zipcodekit load --to mysql
```

By default, Zipcode Kit loads the coordinates into `zipcodekit_points`. The other two tables, `zipcodekit_states` and `zipcodekit_counties`, match each ZIP code to its states and counties.

When you run the command again, your app can read the old rows until the new data is ready. MySQL updates all the tables in one transaction. Your views and foreign keys keep working.

## Find ZIP codes within 5 kilometers

The connector includes the `mysql2` driver. Run the example with the same `ZIPCODEKIT_URL` you used to load the tables.

The first condition lets MySQL use the index on `point` to narrow the search. Then `ST_Distance_Sphere` measures the distance to each remaining point. The query lists ZIP codes within 5,000 meters of your coordinates, nearest first.

```javascript Example of a search near a point
import mysql from 'mysql2/promise';

const connection = await mysql.createConnection({
  uri: process.env.ZIPCODEKIT_URL,
  namedPlaceholders: true,
});

try {
  const [rows] = await connection.query(
    `
    SELECT zip
    FROM zipcodekit_points
    WHERE MBRContains(ST_Buffer(ST_SRID(POINT(:lon, :lat), 4326), :meters * 1.01), point)
      AND ST_Distance_Sphere(point, ST_SRID(POINT(:lon, :lat), 4326)) <= :meters
    ORDER BY ST_Distance_Sphere(point, ST_SRID(POINT(:lon, :lat), 4326))
  `,
    { lon: -104.98, lat: 39.74, meters: 5000 },
  );

  console.table(rows);
} finally {
  await connection.end();
}
```

## Which ZIP code contains a point?

The nearest point can belong to a neighboring ZIP code. To check which area contains your customer's location, use the US Census Bureau's estimates of ZIP code boundaries.

Run the load command with `--include points,states,counties,boundaries`. Zipcode Kit downloads the 326 MB boundary file and loads the shapes into `zipcodekit_boundaries`.

Use `ST_Intersects` to find the shape that contains your point. The [MySQL connector README](https://github.com/BlueRival/zipcodekit-mysql-connector/blob/main/README.md) has the full query and the columns in each table.
