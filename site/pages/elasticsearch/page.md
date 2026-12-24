## US ZIP codes in Elasticsearch

You can look up a ZIP code in Elasticsearch and get its longitude and latitude. You can also start with a longitude and latitude and find the ZIP codes nearby.

[Zipcode Kit](/oss/zipcodekit) loads a point for each ZIP code and the states and counties it covers. If a ZIP code crosses a county line, you get a document for each county.

Your app searches aliases that start with `zipcodekit-`. While Zipcode Kit loads new indexes, your app keeps reading the old ones. Once the new data is complete, Zipcode Kit switches all the aliases in one step.

## Load ZIP codes into Elasticsearch

You need Elasticsearch 9 and Node.js 26 or newer. OpenSearch doesn't work with Zipcode Kit.

Install Zipcode Kit and the Elasticsearch connector together. Replace the address, user name and password with your own.

```shell Example of a load
npm install zipcodekit @zipcodekit/elasticsearch
export ZIPCODEKIT_URL='https://user:password@localhost:9200'
npx zipcodekit load --to elasticsearch
```

## Find ZIP codes near a point

The Elasticsearch connector comes with the `@elastic/elasticsearch` driver. This program uses the same address you set for the load. It prints the ZIP codes within 5,000 meters of the point, nearest first.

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

## Find the ZIP code that contains a point

To find nearby ZIP codes, Elasticsearch only needs a point for each ZIP code. To find which ZIP code contains your point, Elasticsearch needs the shape of each ZIP code area.

Add `--include points,states,counties,boundaries` to the load command. The boundaries are a 326 MB download.

[All four queries and every field in the Elasticsearch connector README](https://github.com/BlueRival/zipcodekit-elasticsearch-connector/blob/main/README.md)
