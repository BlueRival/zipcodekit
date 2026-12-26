## Find ZIP codes near a point on a map

Someone clicks a map to see which ZIP codes are nearby. Your app sends the longitude and latitude of the click to OpenSearch. OpenSearch can list the ZIP codes in order of distance from that point.

If you're new to ZIP codes, read [how US ZIP codes work](/oss/zipcodekit/zip-codes).

[Zipcode Kit](/oss/zipcodekit) gives each index a name called an alias. Search `zipcodekit-points` for coordinates. Use `zipcodekit-states` or `zipcodekit-counties` to list ZIP codes in a state or county.

## Load ZIP codes into OpenSearch

You'll need OpenSearch 3 or a 2.x release starting with 2.19. Zipcode Kit requires Node.js 22 or newer. If you use Elasticsearch, install the [Elasticsearch connector](/oss/zipcodekit/elasticsearch).

Set `ZIPCODEKIT_URL` to your OpenSearch address. Include your username and password in the address.

```shell Install the OpenSearch connector and load the default indexes
npm install zipcodekit @zipcodekit/opensearch
export ZIPCODEKIT_URL='https://user:password@localhost:9200'
npx zipcodekit load --to opensearch
```

Zipcode Kit builds the new indexes while your app searches the old ones. When the new indexes are ready, Zipcode Kit switches all their aliases at once. Each search sees one version of the data.

Zipcode Kit keeps the old indexes until the next load starts. A search that's still reading those indexes has until then to finish.

## Choose aliases for the OpenSearch indexes

Use `--tables` to set the aliases your app searches. The example uses `zip-points` for coordinates and `zip-states` for states. The counties index keeps its default alias, `zipcodekit-counties`.

```shell Load ZIP codes with custom aliases for points and states
npx zipcodekit load --to opensearch \
  --tables points=zip-points,states=zip-states
```

Start each alias with a lowercase letter. Use only lowercase letters, digits, underscores and hyphens. An alias can have up to 48 characters. You can't start a custom alias with `zipcodekit`.

To preview an update, replace `load` with `plan`. Use the same aliases for each load. If you change them, the old aliases still point to the old data.

## Find ZIP codes within 5 kilometers

The connector includes the `@opensearch-project/opensearch` client. Run the example in the shell where you set `ZIPCODEKIT_URL`. If you chose `zip-points` as your alias, use it in place of `zipcodekit-points`.

The `geo_distance` query finds ZIP code points within 5,000 meters of the map coordinates. The `_geo_distance` sort puts the nearest point first.

```javascript List nearby ZIP codes in order of distance
import { Client } from '@opensearch-project/opensearch';

const client = new Client({ node: process.env.ZIPCODEKIT_URL });
const point = { lon: -104.98, lat: 39.74 };

try {
  const result = await client.search({
    index: 'zipcodekit-points',
    body: {
      size: 10000,
      query: { geo_distance: { distance: '5000m', point } },
      sort: { _geo_distance: { point } },
    },
  });

  for (const hit of result.body.hits.hits) {
    console.log(hit._source.zip);
  }
} finally {
  await client.close();
}
```

## Which ZIP code area contains the map location?

The nearest ZIP code point can be across the street in another ZIP code. To find the area you clicked, search the US Census Bureau's estimates of ZIP code boundaries.

Add `--include points,states,counties,boundaries` to the load command. Zipcode Kit downloads 326 MB of boundaries. The default alias for the boundary index is `zipcodekit-boundaries`.

Use a `geo_shape` query with the `intersects` relation. The [OpenSearch connector README](https://github.com/BlueRival/zipcodekit-opensearch-connector/blob/main/README.md) shows the full query and the fields in each index.
