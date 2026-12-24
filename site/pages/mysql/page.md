## US ZIP codes in your MySQL database

With Zipcode Kit, your app can look up the longitude and latitude of a ZIP code, find every state and county it covers and search for ZIP codes near a point.

When you load new data, your app keeps reading the old data until the new data is complete. Then MySQL switches all the parts in one transaction. Your views and foreign keys keep working.

## Load ZIP codes into MySQL

You need MySQL 8.0.26 or newer and Node.js 26 or newer. MariaDB doesn't work with Zipcode Kit.

Install Zipcode Kit and its MySQL connector together. Use your database address for `ZIPCODEKIT_URL`. Keep `?ssl={}` at the end so the driver encrypts the connection and checks the server's certificate.

```shell Example of a load
npm install zipcodekit @zipcodekit/mysql
export ZIPCODEKIT_URL='mysql://user:password@localhost:3306/mydatabase?ssl={}'
npx zipcodekit load --to mysql
```

By default, Zipcode Kit loads points, states and counties. The tables in your database all start with `zipcodekit_`.

## Find ZIP codes within 5,000 meters of a point

The MySQL connector comes with the `mysql2` driver. This program uses the same database address you set for the load. It prints the ZIP codes whose points are within 5,000 meters of longitude -104.98 and latitude 39.74, nearest first.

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

## Find the ZIP code that contains a point

You only need the points to find ZIP codes nearby. To find which ZIP code contains the point, you need the shape of each ZIP code area.

Add `--include points,states,counties,boundaries` to the load command. The boundaries are a 326 MB download.

[The other three queries and every field in the MySQL tables](https://github.com/BlueRival/zipcodekit-mysql-connector/blob/main/README.md)
