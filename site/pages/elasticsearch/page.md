## Search ZIP codes by location, state or county

If a shopper enters a ZIP code in your store finder, look up the ZIP code in `zipcodekit-points`. You can use the longitude and latitude as the starting point for the store search.

[Zipcode Kit](/oss/zipcodekit) creates an alias for each index. By default, your app can search `zipcodekit-points`, `zipcodekit-states` and `zipcodekit-counties`. A ZIP code that crosses a county line has a document for each county.

During an update, the aliases still point to the old indexes. When Zipcode Kit finishes building the new indexes, it switches all the aliases at once. Your app keeps using the same names.

## Install Zipcode Kit and load the indexes

You'll need Elasticsearch 9 and Node.js 22 or later. Zipcode Kit doesn't support OpenSearch.

Install `zipcodekit` and `@zipcodekit/elasticsearch`. Set `ZIPCODEKIT_URL` to your Elasticsearch address with your username and password. The `--to elasticsearch` option selects the Elasticsearch connector.

```shell Example of a load
npm install zipcodekit @zipcodekit/elasticsearch
export ZIPCODEKIT_URL='https://user:password@localhost:9200'
npx zipcodekit load --to elasticsearch
```

## Find ZIP codes within 5 kilometers

The connector includes the `@elastic/elasticsearch` client. Run the example in the shell where you set `ZIPCODEKIT_URL`.

The `geo_distance` query finds ZIP code points within 5,000 meters of the coordinates you supply. Sorting by `_geo_distance` puts the closest ZIP codes first.

```javascript Example of a search near a point
import { Client } from '@elastic/elasticsearch';

const client = new Client({ node: process.env.ZIPCODEKIT_URL });
const point = { lon: -104.98, lat: 39.74 };

try {
  const result = await client.search({
    index: 'zipcodekit-points',
    size: 10000,
    query: { geo_distance: { distance: '5000m', point } },
    sort: { _geo_distance: { point } },
  });

  for (const hit of result.hits.hits) {
    console.log(hit._source.zip);
  }
} finally {
  await client.close();
}
```

## Which ZIP code contains a point?

The nearest point can belong to a neighboring ZIP code. To find the area that contains your coordinates, use the US Census Bureau's estimates of ZIP code boundaries.

Run the load command with `--include points,states,counties,boundaries`. Zipcode Kit downloads the 326 MB boundary file. Your app can then search the shapes through the `zipcodekit-boundaries` alias.

Use a `geo_shape` query with the `intersects` relation. The [Elasticsearch connector README](https://github.com/BlueRival/zipcodekit-elasticsearch-connector/blob/main/README.md) has the full query and the fields in each index.
