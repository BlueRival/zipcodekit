## Open the client and look up a ZIP code

Follow the [database setup instructions](/oss/zipcodekit/databases) to load the data. Install the package for your database where your app runs. Give the app's database user read access to the ZIP code data.

Pass your database address to `connect()`. Pass the ZIP code as text so you keep all five digits, including any zero at the start. The [guide to US ZIP codes](/oss/zipcodekit/zip-codes) explains what you can look up.

<div class="zipcodekit-choice">

<div data-database="elasticsearch">
<p class="zipcodekit-name">Elasticsearch</p>

```javascript Connect to Elasticsearch
import { connect } from '@zipcodekit/elasticsearch';

const url = 'https://user:password@localhost:9200';
const zips = await connect({ url });
```

</div>

<div data-database="mariadb">
<p class="zipcodekit-name">MariaDB</p>

```javascript Connect to MariaDB
import { connect } from '@zipcodekit/mariadb';

const url = 'mysql://user:password@localhost:3306/mydatabase?ssl={}';
const zips = await connect({ url });
```

</div>

<div data-database="mongodb">
<p class="zipcodekit-name">MongoDB</p>

```javascript Connect to MongoDB
import { connect } from '@zipcodekit/mongodb';

const url = 'mongodb://user:password@localhost:27017/mydatabase';
const zips = await connect({ url });
```

</div>

<div data-database="mysql">
<p class="zipcodekit-name">MySQL</p>

```javascript Connect to MySQL
import { connect } from '@zipcodekit/mysql';

const url = 'mysql://user:password@localhost:3306/mydatabase?ssl={}';
const zips = await connect({ url });
```

</div>

<div data-database="opensearch">
<p class="zipcodekit-name">OpenSearch</p>

```javascript Connect to OpenSearch
import { connect } from '@zipcodekit/opensearch';

const url = 'https://user:password@localhost:9200';
const zips = await connect({ url });
```

</div>

<div data-database="postgres">
<p class="zipcodekit-name">PostgreSQL</p>

```javascript Connect to PostgreSQL
import { connect } from '@zipcodekit/postgres';

const url = 'postgres://user:password@localhost:5432/mydatabase';
const zips = await connect({ url });
```

</div>

</div>

```javascript Look up the point for 80203, in every database
try {
  console.log(await zips.find('80203'));
  // {
  //   zip: '80203',
  //   lon: -104.982764,
  //   lat: 39.731419,
  //   landM2: 2830222,
  //   waterM2: 0,
  //   tags: ['standard'],
  // }
} finally {
  await zips.close();
}
```

Open one client when your app starts. It keeps its database connections open and can answer many calls at once. Call `close()` when your app stops.

## Which part does each method need?

Zipcode Kit loads `points`, `states` and `counties` by default. To add `boundaries`, the outlines of ZIP code areas, pass `--include points,states,counties,boundaries` to `load`.

| Method                    | What it returns                                                             | Part it needs |
| ------------------------- | --------------------------------------------------------------------------- | ------------- |
| `find(zip)`               | The ZIP code, its point, land and water sizes in square meters, and `tags`. | `points`      |
| `near(place, kilometers)` | ZIP codes within that distance by point, nearest first, with `tags`.        | `points`      |
| `distance(from, to)`      | The distance in kilometers between the points of two ZIP codes.             | `points`      |
| `states(zip)`             | States the ZIP code is in, with the most ZIP code land first.               | `states`      |
| `inState(state)`          | ZIP codes in a state, in ZIP code order. Pass the state's two letters.      | `states`      |
| `counties(zip)`           | Counties the ZIP code is in, with the most ZIP code land first.             | `counties`    |
| `inCounty(county)`        | ZIP codes in a county, in ZIP code order. Pass the county's five digits.    | `counties`    |
| `containing(place)`       | ZIP codes whose areas contain the place, in ZIP code order.                 | `boundaries`  |
| `boundary(zip)`           | The ZIP code's outline in GeoJSON, a format for geographic data.            | `boundaries`  |
| `loaded()`                | The parts in the database and the year of each.                             | None          |
| `close()`                 | No value. It closes the database connections.                               | None          |

Pass a place as `{ lon, lat }`. Longitude (`lon`) measures how far east or west a place is. Latitude (`lat`) measures how far north or south it is. Both are in degrees.

The `tags` list says what type the ZIP code is. The types come from the US Postal Service.

If a ZIP code is missing from the data, `find()`, `distance()` and `boundary()` return `undefined`. That's also what `boundary()` returns for a ZIP code without an area. Lookups that return lists can return an empty list.

## Find ZIP codes near a place

Each `near()` result includes `kilometers`, the distance from the place you pass in to the ZIP code's point.

The `near()` results can include ZIP codes without an area. Their `landM2` and `waterM2` are both 0. Keep results with `landM2 > 0` if you only want ZIP codes with land area.

## Fill in the state and county on a form

A county is a unit of local government within a state. Use the results of `states()` and `counties()` to fill in the choices on your form.

If the ZIP code covers more than one state, use the `state` field on each county to show only the counties in the chosen state.

When a ZIP code has one state and several counties, fill in the state and let the customer choose a county.

## Find the ZIP code that contains a place

Use `containing()` when you need the ZIP code area at a location. The nearest ZIP code point can be in a different area. A place on the line between two areas can be in both.

## What happens when a part is missing?

If a lookup needs a part you haven't loaded, it fails with a `ClientError` whose `code` is `not_loaded`. The message gives you the command to load the part. After the load, call the method again on the same client while your app keeps running.

Import `ClientError` from the same package as `connect` before running this example with your open client.

```javascript Catch a missing part
try {
  console.log(await zips.containing({ lon: -104.98, lat: 39.74 }));
  // ['80203']
} catch (error) {
  if (error instanceof ClientError && error.code === 'not_loaded') {
    console.error(error.message);
  } else {
    throw error;
  }
} finally {
  await zips.close();
}
```

## Use the names you chose for the load

Pass the same names to `connect()` that you chose when you loaded the data.

| Load option  | Client option | Where to use it                                                                                    |
| ------------ | ------------- | -------------------------------------------------------------------------------------------------- |
| `--database` | `database`    | PostgreSQL, MongoDB, MySQL and MariaDB.                                                            |
| `--schema`   | `schema`      | PostgreSQL only. A schema is a group of tables.                                                    |
| `--tables`   | `tables`      | All six packages. Pass a name for each part you named, such as `tables: { points: 'zip_points' }`. |

In MongoDB, `tables` names collections, which are groups of documents. In Elasticsearch and OpenSearch, `tables` gives the index aliases, which are the names your app uses to search the indexes.

## Change databases

All six database packages use the same lookup code. To switch databases, change the package name in the import and the database address.

Very close to a boundary, `containing()` can give a different answer because databases draw the GPS line between two corners differently. The difference comes from how each database calculates GPS boundaries, not from a difference in Zipcode Kit's code.

## Use versions that work together

On the machine that loads the data, match the first two version numbers of `zipcodekit` and the database package. For example, use `0.5.x` of both.

The app only needs the database package. An app on 0.3 or 0.4 works with data that 0.5 loaded.

With data loaded by 0.3 or 0.4, a 0.5 app's `find()`, `near()` and `distance()` calls fail with `older_layout` until you load the data again with 0.5. Its `states()` and `counties()` calls still work.

When moving to 0.5, load the data with 0.5 first, then update the app's database package.

If the data came from a package with a higher first version number than the app's package, lookups fail with `newer_layout`. Update the app's database package.

### Examples of versions that do and don't work together

The table leaves off the `@zipcodekit/` prefix from each database package name.

| Works? | Database      | zipcodekit | Package that loads | Package in the app | Why                                            |
| ------ | ------------- | ---------- | ------------------ | ------------------ | ---------------------------------------------- |
| Yes    | postgres      | 0.5.1      | 0.5.0              | 0.5.0              | The app has the same minor version.            |
| Yes    | mysql         | 0.5.1      | 0.5.0              | 0.4.5              | The app is older and has the client.           |
| Yes    | mongodb       | 0.5.0      | 0.5.0              | 0.4.0              | The app is older and has the client.           |
| Yes    | mariadb       | 0.5.1      | 0.5.0              | 0.3.0              | The app is older and has the client.           |
| Yes    | elasticsearch | 0.5.0      | 0.5.0              | 0.4.5              | The app is older and has the client.           |
| Yes    | opensearch    | 0.5.1      | 0.5.0              | 0.3.0              | The app is older and has the client.           |
| Yes    | postgres      | 0.4.11     | 0.4.5              | 0.4.5              | The app has the same minor version.            |
| Yes    | mysql         | 0.4.4      | 0.4.0              | 0.4.3              | The app has the same minor version.            |
| Yes    | mongodb       | 0.4.11     | 0.4.5              | 0.3.0              | The app is older and has the client.           |
| Yes    | mariadb       | 0.2.8      | 0.2.3              | 0.3.0              | The app is newer and can read this data.       |
| Yes    | elasticsearch | 0.2.8      | 0.2.4              | 0.4.5              | The app is newer and can read this data.       |
| Yes    | opensearch    | 0.3.0      | 0.3.0              | 0.4.5              | The app is newer and can read this data.       |
| Yes    | mongodb       | 0.1.13     | 0.1.4              | 0.4.5              | The app is newer and can read this data.       |
| No     | postgres      | 0.4.11     | 0.4.5              | 0.5.0              | A 0.5 app can't look up points in older data.  |
| No     | mongodb       | 0.4.11     | 0.4.5              | 0.5.0              | A 0.5 app can't look up points in older data.  |
| No     | elasticsearch | 0.3.1      | 0.3.0              | 0.5.0              | A 0.5 app can't look up points in older data.  |
| No     | postgres      | 0.5.1      | 0.4.5              | Any                | npm refuses to install the first two together. |
| No     | postgres      | 0.4.11     | 0.5.0              | Any                | npm refuses to install the first two together. |
| No     | mysql         | 0.5.1      | 0.3.0              | Any                | npm refuses to install the first two together. |
| No     | mariadb       | 0.4.11     | 0.2.3              | Any                | npm refuses to install the first two together. |
| No     | mongodb       | 0.2.8      | 0.3.0              | Any                | npm refuses to install the first two together. |
| No     | opensearch    | 0.5.1      | 0.2.1              | Any                | npm refuses to install the first two together. |
| No     | postgres      | 0.5.1      | 0.5.0              | 0.2.3              | The app's version has no client.               |
| No     | mongodb       | 0.5.1      | 0.5.0              | 0.1.4              | The app's version has no client.               |
| No     | opensearch    | 0.5.1      | 0.5.0              | 0.2.1              | The app's version has no client.               |

In version 0.3, open the client with `openClient()`. Versions 0.1 and 0.2 have no client.

## When you still need a query

Write a database query to combine ZIP code data with your own tables, or if your app uses a language other than JavaScript or TypeScript. The [databases page](/oss/zipcodekit/databases) links to query examples.
