## Search ZIP codes by location, state or county

If a shopper enters a ZIP code in your store finder, look up the ZIP code in `zipcodekit-points`. You can use the longitude and latitude as the starting point for the store search.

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

## Choose the index aliases your app searches

With `--tables`, you can choose an alias for each Elasticsearch index. For example, you can search for ZIP code coordinates through `zip-points` and look up states through `zip-states`.

```shell Load ZIP codes with your own index aliases
npx zipcodekit load --to elasticsearch \
  --tables points=zip-points,states=zip-states
```

The counties keep their default alias, `zipcodekit-counties`. Start each alias with a lowercase letter. You can use lowercase letters, digits, underscores and hyphens.

Use the same options with `plan` to preview the changes. Use the same aliases each time you run `load`. If you choose new aliases, the old ones still point to the old data.

## Find ZIP codes within 5 kilometers

The connector includes the `@elastic/elasticsearch` client. Run the example in the shell where you set `ZIPCODEKIT_URL`. If you named the alias `zip-points`, replace `zipcodekit-points` with `zip-points` in the search.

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

Add `--include points,states,counties,boundaries` to your load command. Zipcode Kit downloads the 326 MB boundary file. The default alias for the shapes is `zipcodekit-boundaries`.

Use a `geo_shape` query with the `intersects` relation. The [Elasticsearch connector README](https://github.com/BlueRival/zipcodekit-elasticsearch-connector/blob/main/README.md) has the full query and the fields in each index.
