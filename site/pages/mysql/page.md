## Look up the counties for a ZIP code

If you want to fill in the county on a delivery form, look up the customer's ZIP code in `zipcodekit_counties`. You may get more than one row. Of the 33,791 ZIP codes in the Census Bureau's 2026 data, 10,186 cross county lines.

If you're new to ZIP codes, read [how US ZIP codes work](/oss/zipcodekit/zip-codes).

Zipcode Kit gives you a row for each county so you can let the customer choose. The state and county records come from 2020.

## Install Zipcode Kit and load the tables

You'll need MySQL 8.0.26 or later and Node.js 22 or later. If you use MariaDB, install the [MariaDB connector](/oss/zipcodekit/mariadb).

Install `zipcodekit` and `@zipcodekit/mysql`. Set `ZIPCODEKIT_URL` to your MySQL address. Keep `?ssl={}` at the end of the address so the driver encrypts the connection and checks the server's certificate.

```shell Example of a load
npm install zipcodekit @zipcodekit/mysql
export ZIPCODEKIT_URL='mysql://user:password@localhost:3306/mydatabase?ssl={}'
npx zipcodekit load --to mysql
```

By default, Zipcode Kit loads the coordinates into `zipcodekit_points`. The other two tables, `zipcodekit_states` and `zipcodekit_counties`, match each ZIP code to its states and counties.

When you run the command again, your app can read the old rows until the new data is ready. MySQL updates all the tables in one transaction. Your views and foreign keys keep working.

## Choose the database and table names

Use `--database` to load ZIP codes into a different database from the one in `ZIPCODEKIT_URL`. The database must already exist. With `--tables`, you can choose a name for each table.

```shell Load ZIP codes into the maps database
npx zipcodekit load --to mysql --database maps \
  --tables points=zip_points,states=zip_states
```

The coordinates go into `zip_points` and the states go into `zip_states`. The counties keep their default table name, `zipcodekit_counties`.

Use the same options with `plan` to preview the changes. When you run `load` again, use the same names to update the same tables. If you choose new names, Zipcode Kit leaves the old tables alone.

## Find ZIP codes within 5 kilometers

The example uses the default table names and the `mysql2` driver that comes with the connector. If you used the `maps` example, set `ZIPCODEKIT_URL` to the address of `maps` and replace `zipcodekit_points` with `zip_points`.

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

Add `--include points,states,counties,boundaries` to your load command. Zipcode Kit downloads the 326 MB boundary file. By default, the shapes go into `zipcodekit_boundaries`.

Use `ST_Intersects` to find the shape that contains your point. The [MySQL connector README](https://github.com/BlueRival/zipcodekit-mysql-connector/blob/main/README.md) has the full query and the columns in each table.
