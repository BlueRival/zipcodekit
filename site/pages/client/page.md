## Open the client and look up a ZIP code

Install the package for your selected database where your app runs. Load the data first using the [database setup instructions](/oss/zipcodekit/databases). The database user your app connects as only needs permission to read the ZIP code data.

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

Once connected, use the same lookup code for all six databases. To switch databases, change the package name in the import and the database address above.

```javascript Look up the point for 80203, in every database
try {
  console.log(await zips.find('80203'));
} finally {
  await zips.close();
}
```

Open one client when your app starts. It keeps its database connections open and can answer many calls at once. Call `close()` when your app stops.

## Which part does each method need?

Zipcode Kit loads `points`, `states` and `counties` by default. To add `boundaries`, the outlines of ZIP code areas, pass `--include points,states,counties,boundaries` to `load`.

| Method                    | What it returns                                                                  | Part it needs |
| ------------------------- | -------------------------------------------------------------------------------- | ------------- |
| `find(zip)`               | The ZIP code, a point in its area and its land and water sizes in square meters. | `points`      |
| `near(place, kilometers)` | ZIP codes whose points are within that distance, nearest first.                  | `points`      |
| `distance(from, to)`      | The distance in kilometers between the points of two ZIP codes.                  | `points`      |
| `states(zip)`             | States the ZIP code is in, with the most ZIP code land first.                    | `states`      |
| `inState(state)`          | ZIP codes in a state, in ZIP code order. Pass the state's two letters.           | `states`      |
| `counties(zip)`           | Counties the ZIP code is in, with the most ZIP code land first.                  | `counties`    |
| `inCounty(county)`        | ZIP codes in a county, in ZIP code order. Pass the county's five digits.         | `counties`    |
| `containing(place)`       | ZIP codes whose areas contain the place, in ZIP code order.                      | `boundaries`  |
| `boundary(zip)`           | The ZIP code's outline in GeoJSON, a format for geographic data.                 | `boundaries`  |
| `loaded()`                | The parts in the database and the year of each.                                  | None          |
| `close()`                 | No value. It closes the database connections.                                    | None          |

Pass a place as `{ lon, lat }`. Longitude (`lon`) measures how far east or west a place is. Latitude (`lat`) measures how far north or south it is. Both are in degrees.

If a ZIP code is missing from the data, `find()`, `distance()` and `boundary()` return `undefined`. Lookups that return lists can return an empty list.

## Find ZIP codes near a place

Call `near({ lon: -104.98, lat: 39.74 }, 2)` to find ZIP code points within 2 kilometers of a place. Each result includes `kilometers`, the distance from the place to the ZIP code's point.

## Fill in the state and county on a form

A county is a unit of local government within a state. Call `states('80002')` for the state choices and `counties('80002')` for the county choices.

If the ZIP code covers more than one state, use the `state` field on each county to show only the counties in the chosen state.

For `80002`, fill in Colorado and let the customer choose between Jefferson County and Adams County.

## Find the ZIP code that contains a place

Call `containing({ lon: -104.98, lat: 39.74 })` to find the ZIP code area at those coordinates. The nearest ZIP code point can be in a different area. A place on the line between two areas can be in both.

## What happens when a part is missing?

If a lookup needs a part you haven't loaded, it fails with a `ClientError` whose `code` is `not_loaded`. The message gives you the command to load the part. After the load, call the method again on the same client while your app keeps running.

Import `ClientError` from the same package as `connect` before running this example with your open client.

```javascript Catch a missing part
try {
  console.log(await zips.containing({ lon: -104.98, lat: 39.74 }));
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

All six database packages have the same client. To switch databases, change the package name in the import and the database address in the connection example above. If you chose custom names for the new load, pass those names to `connect()`.

The lookup methods give the same answers across databases.

Very close to a boundary, `containing()` can give a different answer because databases draw the GPS line between two corners differently. The difference comes from how each database calculates GPS boundaries, not from a difference in Zipcode Kit's code.

## Use versions that work together

On the machine that loads the data, match the first two version numbers of `zipcodekit` and the database package. For example, use `0.4.x` of both.

The app only needs the database package. It can use an older package with the same first version number as the one that loaded the data, as long as it has the client. It can also use a newer package.

If the older data lacks something the client needs, you get `older_layout`. Load the data again with the newer version.

If a newer major version, the first version number, loaded the data, you get `newer_layout`. Update the app's database package.

## When you still need a query

Use a query, a request you write for the database, when you need to combine ZIP code data with your own tables.

Use queries when your app is written in a language other than JavaScript or TypeScript. The [databases page](/oss/zipcodekit/databases) links to query examples for your database.
