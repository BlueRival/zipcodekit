## Look up the counties for a ZIP code

To fill in the county on a delivery form, pass the customer's ZIP code to `counties()`. You may get more than one county. Of the 33,791 ZIP codes in the Census Bureau's 2026 data, 10,186 cross county lines.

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

A machine that only runs your Node.js app needs only `@zipcodekit/mysql`.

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

If you used the `maps` example, pass `database: 'maps'` and `tables: { points: 'zip_points', states: 'zip_states' }` to `openClient()`.

## Find ZIP codes within 5 kilometers

Run this example in the shell where you set `ZIPCODEKIT_URL`. It finds ZIP code points within 5 kilometers of longitude -104.98 and latitude 39.74, nearest first.

```javascript Example of a search near a point
import { openClient } from '@zipcodekit/mysql';

const zips = await openClient({ url: process.env.ZIPCODEKIT_URL });

try {
  const nearby = await zips.near({ lon: -104.98, lat: 39.74 }, 5);
  console.log(nearby.map(({ zip }) => zip));
} finally {
  await zips.close();
}
```

## Which ZIP code contains a point?

The nearest point can belong to a neighboring ZIP code. To check which area contains your customer's location, use the US Census Bureau's estimates of ZIP code boundaries.

Add `--include points,states,counties,boundaries` to your load command. Zipcode Kit downloads the 326 MB boundary file. By default, the shapes go into `zipcodekit_boundaries`.

Inside the `try` block above, call `await zips.containing({ lon: -104.98, lat: 39.74 })` to find the ZIP code area that contains the point.

The [MySQL connector README](https://github.com/BlueRival/zipcodekit-mysql-connector/blob/main/README.md) has query examples and lists the columns in each table.
