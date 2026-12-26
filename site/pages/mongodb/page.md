## Look up a ZIP code in MongoDB

If someone enters a ZIP code in your store finder, call `find()` to look up its longitude and latitude. Use those coordinates as the starting point for your search.

If you're new to ZIP codes, read [how US ZIP codes work](/oss/zipcodekit/zip-codes).

By default, Zipcode Kit puts one document per ZIP code in `zipcodekit_points`. You'll find the states and counties for the same ZIP code in `zipcodekit_states` and `zipcodekit_counties`.

## Install Zipcode Kit and load the collections

You'll need Node.js 22 or newer. If you're on Node.js 22, the MongoDB driver requires 22.24 or later.

Install `zipcodekit` and `@zipcodekit/mongodb`. Set `ZIPCODEKIT_URL` to your MongoDB address. If the address doesn't name a database, the default is `zipcodekit`.

```shell Example of a load
npm install zipcodekit @zipcodekit/mongodb
export ZIPCODEKIT_URL='mongodb://user:password@localhost:27017/mydatabase'
npx zipcodekit load --to mongodb
```

A machine that only runs your Node.js app needs only `@zipcodekit/mongodb`.

By default, `npx zipcodekit load --to mongodb` loads points, states and counties. In this example, MongoDB stores the three collections in `mydatabase`.

Your app reads the old data until the new collections are ready. MongoDB replaces one collection at a time, so a query can see new points and old counties. A reload removes any indexes you added yourself.

A query that's running when MongoDB replaces its collection can fail. If the query fails, your app has to run it again from the start.

## Choose the database and collection names

Use `--database` to load ZIP codes into a different database from the one in `ZIPCODEKIT_URL`. MongoDB creates the database if needed. Use `--tables` to name the collections.

```shell Load ZIP codes into the maps database
npx zipcodekit load --to mongodb --database maps \
  --tables points=zip_points,states=zip_states
```

MongoDB stores the coordinates in `zip_points` and the states in `zip_states`. The counties keep their default collection name, `zipcodekit_counties`.

Use the same options with `plan` to preview the changes. Use them again with `load` to update the same collections. If you choose new names, Zipcode Kit leaves the old collections alone.

If you used the `maps` example, pass `database: 'maps'` and `tables: { points: 'zip_points', states: 'zip_states' }` to `openClient()`.

## Find ZIP codes within 5 kilometers

Run this example in the shell where you set `ZIPCODEKIT_URL`. It finds ZIP code points within 5 kilometers of longitude -104.98 and latitude 39.74, nearest first.

```javascript Example of a search near a point
import { openClient } from '@zipcodekit/mongodb';

const zips = await openClient({ url: process.env.ZIPCODEKIT_URL });

try {
  const nearby = await zips.near({ lon: -104.98, lat: 39.74 }, 5);
  console.log(nearby.map(({ zip }) => zip));
} finally {
  await zips.close();
}
```

## Which ZIP code contains a point?

The nearest point can belong to a neighboring ZIP code. To check which area contains your location, use the US Census Bureau's estimates of ZIP code boundaries.

Add `--include points,states,counties,boundaries` to your load command. Zipcode Kit downloads the 326 MB boundary file. By default, the shapes go into `zipcodekit_boundaries`.

Inside the `try` block above, call `await zips.containing({ lon: -104.98, lat: 39.74 })` to find the ZIP code area that contains the point.

The [MongoDB connector README](https://github.com/BlueRival/zipcodekit-mongodb-connector/blob/main/README.md) has query examples and lists the fields in each collection.
