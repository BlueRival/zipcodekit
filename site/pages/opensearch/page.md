## Find ZIP codes near a point on a map

Someone clicks a map to see which ZIP codes are nearby. Pass the longitude and latitude of the click to `near()`. The client lists ZIP codes in order of distance from that point.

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

A machine that only runs your Node.js app needs only `@zipcodekit/opensearch`.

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

If you chose the aliases above, pass `tables: { points: 'zip-points', states: 'zip-states' }` to `openClient()`.

## Find ZIP codes within 5 kilometers

Run this example in the shell where you set `ZIPCODEKIT_URL`. It finds ZIP code points within 5 kilometers of longitude -104.98 and latitude 39.74, nearest first.

```javascript Example of a search near a point
import { openClient } from '@zipcodekit/opensearch';

const zips = await openClient({ url: process.env.ZIPCODEKIT_URL });

try {
  const nearby = await zips.near({ lon: -104.98, lat: 39.74 }, 5);
  console.log(nearby.map(({ zip }) => zip));
} finally {
  await zips.close();
}
```

## Which ZIP code area contains the map location?

The nearest ZIP code point can be across the street in another ZIP code. To find the area you clicked, search the US Census Bureau's estimates of ZIP code boundaries.

Add `--include points,states,counties,boundaries` to the load command. Zipcode Kit downloads 326 MB of boundaries. The default alias for the boundary index is `zipcodekit-boundaries`.

Inside the `try` block above, call `await zips.containing({ lon: -104.98, lat: 39.74 })` to find the ZIP code area that contains the point.

The [OpenSearch connector README](https://github.com/BlueRival/zipcodekit-opensearch-connector/blob/main/README.md) has query examples and lists the fields in each index.
