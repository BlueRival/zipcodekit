## US ZIP codes in MongoDB

You can look up a ZIP code, list every ZIP code in a state or find the ZIP codes nearest a point. Zipcode Kit puts the location of each ZIP code and the states and counties it covers in your own MongoDB database.

Your app keeps reading the old data until the new data is ready. Then MongoDB switches to the new collections one at a time.

## Load ZIP codes into MongoDB

You need MongoDB and Node.js 22 or newer. On Node.js 22, use 22.24 or newer, because the MongoDB driver needs it. Install Zipcode Kit and its MongoDB connector together. The connector comes with the `mongodb` driver.

```shell Example of a load
npm install zipcodekit @zipcodekit/mongodb
export ZIPCODEKIT_URL='mongodb://user:password@localhost:27017/mydatabase'
npx zipcodekit load --to mongodb
```

Use your own MongoDB address in place of the example. The collections in `mydatabase` all start with `zipcodekit_`.

## Find ZIP codes near a point

This program prints the ZIP codes whose points are within 5,000 meters of longitude -104.98 and latitude 39.74, nearest first. Run the program in the same shell where you set `ZIPCODEKIT_URL`.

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

## Find the ZIP code that contains a point

The nearest ZIP code point and the ZIP code area that contains your point can give you different answers. To find which area contains your point, you need the boundaries.

Add `--include points,states,counties,boundaries` to the load command. The boundaries are a 326 MB download. The other three queries work without them.

[All four MongoDB queries and every field in each collection](https://github.com/BlueRival/zipcodekit-mongodb-connector/blob/main/README.md)
