## Find Nearby ZIP Codes in Your Database

When your app needs ZIP codes near a location, load the ZIP code points into your database and search by distance. This example works with all six databases.

### Preview what the load would change

Before loading into a database your app uses, install Zipcode Kit and the package for that database. Set `ZIPCODEKIT_URL` to the database address and run `plan` to see what the load would change. Your database stays unchanged.

<div class="zipcodekit-choice">

<div data-database="elasticsearch">
<p class="zipcodekit-name">Elasticsearch</p>

```shell Install for Elasticsearch and preview the changes
npm install zipcodekit @zipcodekit/elasticsearch

export ZIPCODEKIT_URL='https://user:password@localhost:9200'
npx zipcodekit plan --to elasticsearch
```

</div>

<div data-database="mariadb">
<p class="zipcodekit-name">MariaDB</p>

```shell Install for MariaDB and preview the changes
npm install zipcodekit @zipcodekit/mariadb

export ZIPCODEKIT_URL='mysql://user:password@localhost:3306/mydatabase?ssl={}'
npx zipcodekit plan --to mariadb
```

</div>

<div data-database="mongodb">
<p class="zipcodekit-name">MongoDB</p>

```shell Install for MongoDB and preview the changes
npm install zipcodekit @zipcodekit/mongodb

export ZIPCODEKIT_URL='mongodb://user:password@localhost:27017/mydatabase'
npx zipcodekit plan --to mongodb
```

</div>

<div data-database="mysql">
<p class="zipcodekit-name">MySQL</p>

```shell Install for MySQL and preview the changes
npm install zipcodekit @zipcodekit/mysql

export ZIPCODEKIT_URL='mysql://user:password@localhost:3306/mydatabase?ssl={}'
npx zipcodekit plan --to mysql
```

</div>

<div data-database="opensearch">
<p class="zipcodekit-name">OpenSearch</p>

```shell Install for OpenSearch and preview the changes
npm install zipcodekit @zipcodekit/opensearch

export ZIPCODEKIT_URL='https://user:password@localhost:9200'
npx zipcodekit plan --to opensearch
```

</div>

<div data-database="postgres">
<p class="zipcodekit-name">PostgreSQL</p>

```shell Install for PostgreSQL and preview the changes
npm install zipcodekit @zipcodekit/postgres

export ZIPCODEKIT_URL='postgres://user:password@localhost:5432/mydatabase'
npx zipcodekit plan --to postgres
```

</div>

</div>

### Load the ZIP code points

To search by distance, you only need the 33,791 ZIP code points. Use `--include points` to load that part by itself.

<div class="zipcodekit-choice">

<div data-database="elasticsearch">
<p class="zipcodekit-name">Elasticsearch</p>

```shell Load the points into Elasticsearch
npx zipcodekit load --to elasticsearch --include points
```

</div>

<div data-database="mariadb">
<p class="zipcodekit-name">MariaDB</p>

```shell Load the points into MariaDB
npx zipcodekit load --to mariadb --include points
```

</div>

<div data-database="mongodb">
<p class="zipcodekit-name">MongoDB</p>

```shell Load the points into MongoDB
npx zipcodekit load --to mongodb --include points
```

</div>

<div data-database="mysql">
<p class="zipcodekit-name">MySQL</p>

```shell Load the points into MySQL
npx zipcodekit load --to mysql --include points
```

</div>

<div data-database="opensearch">
<p class="zipcodekit-name">OpenSearch</p>

```shell Load the points into OpenSearch
npx zipcodekit load --to opensearch --include points
```

</div>

<div data-database="postgres">
<p class="zipcodekit-name">PostgreSQL</p>

```shell Load the points into PostgreSQL
npx zipcodekit load --to postgres --include points
```

</div>

</div>

### Find the nearby ZIP codes

Once the points are loaded, call `connect()` with your database address. The app can use the `ZIPCODEKIT_URL` you set for the load if it has access to that environment variable.

<div class="zipcodekit-choice">

<div data-database="elasticsearch">
<p class="zipcodekit-name">Elasticsearch</p>

```javascript Connect to Elasticsearch
import { connect } from '@zipcodekit/elasticsearch';

const zips = await connect({ url: process.env.ZIPCODEKIT_URL });
```

</div>

<div data-database="mariadb">
<p class="zipcodekit-name">MariaDB</p>

```javascript Connect to MariaDB
import { connect } from '@zipcodekit/mariadb';

const zips = await connect({ url: process.env.ZIPCODEKIT_URL });
```

</div>

<div data-database="mongodb">
<p class="zipcodekit-name">MongoDB</p>

```javascript Connect to MongoDB
import { connect } from '@zipcodekit/mongodb';

const zips = await connect({ url: process.env.ZIPCODEKIT_URL });
```

</div>

<div data-database="mysql">
<p class="zipcodekit-name">MySQL</p>

```javascript Connect to MySQL
import { connect } from '@zipcodekit/mysql';

const zips = await connect({ url: process.env.ZIPCODEKIT_URL });
```

</div>

<div data-database="opensearch">
<p class="zipcodekit-name">OpenSearch</p>

```javascript Connect to OpenSearch
import { connect } from '@zipcodekit/opensearch';

const zips = await connect({ url: process.env.ZIPCODEKIT_URL });
```

</div>

<div data-database="postgres">
<p class="zipcodekit-name">PostgreSQL</p>

```javascript Connect to PostgreSQL
import { connect } from '@zipcodekit/postgres';

const zips = await connect({ url: process.env.ZIPCODEKIT_URL });
```

</div>

</div>

The search code below is the same for all six databases. It finds the 126 ZIP code points within 50 kilometers of longitude -104.98 and latitude 39.98, nearest first.

```javascript Find ZIP codes within 50 kilometers, in every database
try {
  const nearby = await zips.near({ lon: -104.98, lat: 39.98 }, 50);
  console.log(nearby.map(({ zip }) => zip));
} finally {
  await zips.close();
}
```
