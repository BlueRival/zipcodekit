## Look up a ZIP code in MongoDB

If someone enters a ZIP code in your store finder, you can look up the longitude and latitude in `zipcodekit_points`. Use those coordinates as the starting point for your search.

Zipcode Kit puts one document per ZIP code in `zipcodekit_points`. You'll find the states and counties for the same ZIP code in `zipcodekit_states` and `zipcodekit_counties`.

## Install Zipcode Kit and load the collections

You'll need Node.js 22 or newer. If you're on Node.js 22, the MongoDB driver requires 22.24 or later.

Install `zipcodekit` and `@zipcodekit/mongodb`. Set `ZIPCODEKIT_URL` to your MongoDB address, including the database name. If you leave out the name, Zipcode Kit uses a database called `zipcodekit`.

```shell Example of a load
npm install zipcodekit @zipcodekit/mongodb
export ZIPCODEKIT_URL='mongodb://user:password@localhost:27017/mydatabase'
npx zipcodekit load --to mongodb
```

By default, `npx zipcodekit load --to mongodb` loads points, states and counties. In this example, MongoDB stores the three collections in `mydatabase`.

Your app reads the old data until the new collections are ready. MongoDB replaces one collection at a time, so a query can see new points and old counties. A reload removes any indexes you added yourself.

## Find ZIP codes within 5 kilometers

The connector includes the `mongodb` driver. Run this example in the shell where you set `ZIPCODEKIT_URL`.

Give `$nearSphere` the longitude first and the latitude second. Here, `$maxDistance` limits the search to 5,000 meters. MongoDB returns the ZIP codes in order of distance, nearest first.

```javascript Example of a search near a point
import { MongoClient } from 'mongodb';

const client = new MongoClient(process.env.ZIPCODEKIT_URL);
try {
  await client.connect();
  const points = client.db().collection('zipcodekit_points');
  const matches = await points
    .find({
      point: {
        $nearSphere: {
          $geometry: { type: 'Point', coordinates: [-104.98, 39.74] },
          $maxDistance: 5000,
        },
      },
    })
    .toArray();

  for (const { zip } of matches) {
    console.log(zip);
  }
} finally {
  await client.close();
}
```

## Which ZIP code contains a point?

The first result from `$nearSphere` can be a neighboring ZIP code. To check which area contains your location, use the US Census Bureau's estimates of ZIP code boundaries.

Run the load command with `--include points,states,counties,boundaries`. Zipcode Kit downloads the 326 MB boundary file and stores the shapes in `zipcodekit_boundaries`.

Use `$geoIntersects` to find the shape that contains your point. The [MongoDB connector README](https://github.com/BlueRival/zipcodekit-mongodb-connector/blob/main/README.md) has the full query and the fields in each collection.
