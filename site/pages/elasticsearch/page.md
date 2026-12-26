## Search ZIP codes by location, state or county

If a shopper enters a ZIP code in your store finder, call `find()` to look up its longitude and latitude. You can use those coordinates as the starting point for the store search.

If you're new to ZIP codes, read [how US ZIP codes work](/oss/zipcodekit/zip-codes).

[Zipcode Kit](/oss/zipcodekit) creates an alias for each index. By default, your app can search `zipcodekit-points`, `zipcodekit-states` and `zipcodekit-counties`. A ZIP code that crosses a county line has a document for each county.

During an update, the aliases still point to the old indexes. When Zipcode Kit finishes building the new indexes, it switches all the aliases at once. Your app keeps using the same names.

## Install Zipcode Kit and load the indexes

You'll need Elasticsearch 9 and Node.js 22 or later. If you use OpenSearch, install the [OpenSearch connector](/oss/zipcodekit/opensearch).

Install `zipcodekit` and `@zipcodekit/elasticsearch`. Set `ZIPCODEKIT_URL` to your Elasticsearch address with your username and password. The `--to elasticsearch` option selects the Elasticsearch connector.

```shell Example of a load
npm install zipcodekit @zipcodekit/elasticsearch
export ZIPCODEKIT_URL='https://user:password@localhost:9200'
npx zipcodekit load --to elasticsearch
```

A machine that only runs your Node.js app needs only `@zipcodekit/elasticsearch`.

## Choose the index aliases your app searches

With `--tables`, you can choose an alias for each Elasticsearch index. For example, you can search for ZIP code coordinates through `zip-points` and look up states through `zip-states`.

```shell Load ZIP codes with your own index aliases
npx zipcodekit load --to elasticsearch \
  --tables points=zip-points,states=zip-states
```

The counties keep their default alias, `zipcodekit-counties`. Start each alias with a lowercase letter. You can use lowercase letters, digits, underscores and hyphens.

Use the same options with `plan` to preview the changes. Use the same aliases each time you run `load`. If you choose new aliases, the old ones still point to the old data.

If you chose the aliases above, pass `tables: { points: 'zip-points', states: 'zip-states' }` to `openClient()`.

## Find ZIP codes within 5 kilometers

Run this example in the shell where you set `ZIPCODEKIT_URL`. It finds ZIP code points within 5 kilometers of longitude -104.98 and latitude 39.74, nearest first.

```javascript Example of a search near a point
import { openClient } from '@zipcodekit/elasticsearch';

const zips = await openClient({ url: process.env.ZIPCODEKIT_URL });

try {
  const nearby = await zips.near({ lon: -104.98, lat: 39.74 }, 5);
  console.log(nearby.map(({ zip }) => zip));
} finally {
  await zips.close();
}
```

## Which ZIP code contains a point?

The nearest point can belong to a neighboring ZIP code. To find the area that contains your coordinates, use the US Census Bureau's estimates of ZIP code boundaries.

Add `--include points,states,counties,boundaries` to your load command. Zipcode Kit downloads the 326 MB boundary file. The default alias for the shapes is `zipcodekit-boundaries`.

Inside the `try` block above, call `await zips.containing({ lon: -104.98, lat: 39.74 })` to find the ZIP code area that contains the point.

The [Elasticsearch connector README](https://github.com/BlueRival/zipcodekit-elasticsearch-connector/blob/main/README.md) has query examples and lists the fields in each index.
