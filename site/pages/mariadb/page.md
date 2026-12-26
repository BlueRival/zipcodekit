## List the ZIP codes in a state

Your customer chooses Colorado on a shipping form. To list the ZIP codes in Colorado, select the `zip` column from `zipcodekit_states` where `state` is `CO`. Each ZIP code has a row for every state it covers.

If you're new to ZIP codes, read [how US ZIP codes work](/oss/zipcodekit/zip-codes).

[Zipcode Kit](/oss/zipcodekit) also loads coordinates into `zipcodekit_points`. If you need the counties for a ZIP code, look it up in `zipcodekit_counties`. A ZIP code that crosses a county line has a row for each county.

## Load ZIP codes into MariaDB

You'll need MariaDB 10.11 or newer. Zipcode Kit requires Node.js 22 or newer. If you use MySQL, install the [MySQL connector](/oss/zipcodekit/mysql).

Set `ZIPCODEKIT_URL` to your MariaDB address. The address starts with `mysql://` because the connector uses the `mysql2` driver. With `?ssl={}`, the driver encrypts the connection. It also checks the server's certificate.

```shell Install the MariaDB connector and load the default tables
npm install zipcodekit @zipcodekit/mariadb
export ZIPCODEKIT_URL='mysql://user:password@localhost:3306/mydatabase?ssl={}'
npx zipcodekit load --to mariadb
```

## What happens to searches during an update?

Your app can read the old data while Zipcode Kit prepares new rows. Zipcode Kit then locks the tables you're updating. Searches on those tables wait while MariaDB writes the rows that changed in one transaction. No search gets a mix of old and new data.

How long a search waits depends on how much changed. In our laptop tests, the longest wait was less than 0.01 seconds when nothing changed. It was 0.5 seconds when every row in the default tables changed, and 7.5 seconds when every boundary changed.

Zipcode Kit updates the tables in place, so your views and foreign keys keep working.

## Choose the MariaDB database and table names

Zipcode Kit normally uses the database in `ZIPCODEKIT_URL`. Use `--database` to choose another database that already exists. Use `--tables` to name the tables.

```shell Load coordinates and states into named tables in the maps database
npx zipcodekit load --to mariadb --database maps \
  --tables points=zip_points,states=zip_states
```

In the `maps` database, Zipcode Kit puts coordinates in `zip_points` and states in `zip_states`. The county records go into `zipcodekit_counties` by default.

Replace `load` with `plan` to see which tables would change. Use the same names each time you update those tables. If you pick new names, Zipcode Kit leaves the old tables alone.

## Find ZIP codes within 5 kilometers

The example uses the connector's `mysql2` driver and the default table names. If you loaded the data into `maps`, point `ZIPCODEKIT_URL` at that database. Replace `zipcodekit_points` with `zip_points` if you chose that name.

MariaDB uses the `shape` index to find points in a box around the search area. Then `ST_Distance_Sphere` checks which points are within 5,000 meters of your coordinates. The closest ZIP codes come first.

```javascript Find ZIP codes near a longitude and latitude in MariaDB
import mysql from 'mysql2/promise';

const connection = await mysql.createConnection({
  uri: process.env.ZIPCODEKIT_URL,
  namedPlaceholders: true,
});

try {
  const [rows] = await connection.query(
    `
SELECT zip
FROM zipcodekit_points FORCE INDEX (shape)
WHERE MBRContains(
    LineString(
      POINT(:lon - :meters / (110000 * COS(RADIANS(:lat))), :lat - :meters / 110000),
      POINT(:lon + :meters / (110000 * COS(RADIANS(:lat))), :lat + :meters / 110000)
    ),
    point
  )
  AND ST_Distance_Sphere(point, POINT(:lon, :lat)) <= :meters
ORDER BY ST_Distance_Sphere(point, POINT(:lon, :lat))
`,
    { lon: -104.98, lat: 39.74, meters: 5000 },
  );

  console.table(rows);
} finally {
  await connection.end();
}
```

## Which ZIP code area contains a location?

A location near the edge of a ZIP code area can be closer to the next ZIP code's point. To check which area contains the location, use the US Census Bureau's estimates of ZIP code boundaries.

Add `--include points,states,counties,boundaries` to your load command. The boundary file is a 326 MB download. Zipcode Kit stores the shapes in `zipcodekit_boundaries` by default.

Use `ST_Intersects` to test whether a point falls inside a boundary. The [MariaDB connector README](https://github.com/BlueRival/zipcodekit-mariadb-connector/blob/main/README.md) lists the columns in each table and shows the full query.
