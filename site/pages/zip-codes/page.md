## Which data does your app need?

Zipcode Kit is a command-line tool. It loads `points`, `states` and `counties` by default. You can also load `boundaries` if you need the outline of each ZIP code area.

| What you want to do                                                                 | Which parts to load                                          |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| [Find stores near a customer](/oss/zipcodekit/zip-codes#nearby-stores)              | `points` gives you one location per ZIP code.                |
| [Fill in a delivery form](/oss/zipcodekit/zip-codes#delivery-form)                  | `states` and `counties` give you the choices for each field. |
| [Find the ZIP code at a phone's location](/oss/zipcodekit/zip-codes#phone-location) | `boundaries` gives you the outlines.                         |

## How to read a US address

The last line of a US address can read `Denver, CO 80203`. Denver is the city. The two letters `CO` stand for the state of Colorado. The ZIP code is `80203`.

The US Postal Service assigns ZIP codes to sort and deliver mail. ZIP means Zone Improvement Plan. Other countries call the same idea a postcode or postal code.

The first digit gives you a rough idea of the region. A `0` can mean the Northeast. A `9` can mean the West Coast, Alaska or Hawaii. To find the state, look up all five digits in `states`.

## Which digits to look up

A customer in Boston enters `02108`. If your app converts the entry to a number, the database gets `2108`. The lookup fails. Store ZIP codes as text to keep the first zero.

In Zipcode Kit, 3,197 ZIP codes start with zero. You'll find them in the northeastern US and Puerto Rico.

A customer might enter `80203-1234`. The longer form is called ZIP+4. The last four digits identify a smaller part of the delivery area, such as one side of a street. Zipcode Kit has only the first five digits, so look up `80203`.

## ZIP code types and map areas

The US Postal Service doesn't publish a map of ZIP code areas. The US Census Bureau draws rough areas for some ZIP codes. The Bureau calls each area a ZIP Code Tabulation Area, or ZCTA.

Zipcode Kit has points for ZIP codes with and without a Census area. A ZIP code without an area has a location from GeoNames, but the point can be shared by many ZIP codes in the same city.

Every point has a `tags` list that tells you what kind of mail delivery the ZIP code is for, when that type is known.

| Tag                   | Where mail goes                                                                                                           |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `standard`            | Homes and businesses on streets.                                                                                          |
| `po-box`              | PO boxes, the mailboxes people rent at a post office.                                                                     |
| `single-organization` | One organization, such as a company, university or government office.                                                     |
| `military`            | US military or diplomatic addresses. A second tag is `apo` for Army and Air Force, `fpo` for Navy or `dpo` for embassies. |

No ZIP codes have `single-organization` or `military` tags. An empty `tags` list means the type is unknown. The list alone can't tell you whether a ZIP code is valid.

The White House uses `20500`. The lookup gives you longitude -77.0355 and latitude 38.8946, with no area and an empty `tags` list.

Denver's `80201` also has no area. Its point is at longitude -104.8568 and latitude 39.7263, with tags `["po-box"]`.

A lookup that finds nothing doesn't prove that a ZIP code is wrong. Let the customer enter the address even when the lookup fails.

## Find stores near a customer {#nearby-stores}

When a customer enters `80203`, use `find()` to look up the ZIP code in `points`. For a ZIP code with an area, the point is at or near the middle of that area. Zipcode Kit measures distances between ZIP codes using their points.

Two coordinates tell you where the point is. Longitude (`lon`) measures how far east or west the point lies. Latitude (`lat`) measures how far north or south it lies. Both measurements are in degrees.

The lookup examples use the [app client](/oss/zipcodekit/client) for your database, named `zips`. To try the later lookups, put them inside the `try` block before `zips` closes.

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

The lookup code below is the same for all six databases. To switch databases, change the package name in the import and the database address above.

```javascript The point for 80203, in every database
try {
  console.log(await zips.find('80203'));
} finally {
  await zips.close();
}
```

| zip     |         lon |       lat |  landM2 | waterM2 | tags           |
| ------- | ----------: | --------: | ------: | ------: | -------------- |
| `80203` | -104.982764 | 39.731419 | 2830222 |       0 | `["standard"]` |

The `landM2` and `waterM2` fields give the square meters of land and water in `80203`. PostgreSQL, MySQL and MariaDB use `land_m2` and `water_m2` for those fields.

The `tags` field is a list of text that describes the type of ZIP code when known.

A customer typed `80203-1234` into your store finder. Use `trim()` to remove any spaces at either end. Then use `slice(0, 5)` to keep the five digits Zipcode Kit can look up.

If you have a ZIP code for each store, call `distance()` for each pair of customer and store ZIP codes. It returns the kilometers between the two ZIP code points, or `undefined` if either ZIP code is missing from the data.

```javascript Your stores, nearest first
const stores = [
  { name: 'Boulder', zip: '80302' },
  { name: 'Capitol Hill', zip: '80218' },
  { name: 'Union Station', zip: '80202' },
];

const zip = '80203-1234'.trim().slice(0, 5);
const found = [];
for (const store of stores) {
  const kilometers = await zips.distance(zip, store.zip);
  if (kilometers !== undefined) {
    found.push({ ...store, kilometers });
  }
}
found.sort((a, b) => a.kilometers - b.kilometers);
```

The example finds these distances for the three stores, rounded to one decimal place.

| name          | zip     | kilometers |
| ------------- | ------- | ---------: |
| Capitol Hill  | `80218` |        1.0 |
| Union Station | `80202` |        2.6 |
| Boulder       | `80302` |       45.2 |

The example skips any store whose ZIP code is missing from `points`. If the customer's ZIP code is missing, the list is empty. Ask the customer for a nearby ZIP code or their city, or show all stores.

## How far is the store from the customer?

Two customers at opposite ends of `80203` see the same distance to each store. Your app measures from the point for `80203` to the point for each store's ZIP code. The closest store by ZIP code may differ from the one closest to a customer's home.

ZIP codes without an area often share a point. The distance between two of these ZIP codes in the same city can be 0 kilometers.

Half the ZIP code areas have more than 90 square kilometers of land. The largest is `99557` in Alaska, with 35,431 square kilometers of land.

Zipcode Kit has no city names or street addresses. It can't give you the coordinates of a customer's home from a street address.

## Which ZIP code points are near a store?

Suppose your store is at longitude -104.98 and latitude 39.74. You want ZIP code points within 2 kilometers. Most map queries take longitude first.

Pass the distance to `near()` in kilometers. The `landM2 > 0` filter keeps ZIP codes with land area. Leave the filter out to also get nearby ZIP codes without an area.

```javascript ZIP code points within 2 kilometers
const nearby = await zips.near({ lon: -104.98, lat: 39.74 }, 2);
const withArea = nearby.filter(({ landM2 }) => landM2 > 0);
console.log(withArea.map(({ zip }) => zip));
```

The filtered list is `80264`, `80290`, `80203`, `80293`, `80218`, `80294` and `80202`, in that order. Of these points, `80264` is closest to the store. The store itself is in `80203`.

## Fill in the state and county on a delivery form {#delivery-form}

US states are divided into counties. A county is a unit of local government that can set taxes or provide services. A county isn't a city. In `80203`, Denver is the city. Denver County is the county.

Mail delivery routes can cross state and county lines. In Zipcode Kit, 137 ZIP codes cover parts of two or three states. In all, 10,186 ZIP codes cross county lines. One ZIP code can cover parts of six counties.

Call `states()` for the state choices and `counties()` for the county choices. If the ZIP code crosses a state line, use each county's `state` field to show only the counties in the state the customer chooses.

```javascript Delivery form choices for 80203 and 80002
for (const zip of ['80203', '80002']) {
  const states = await zips.states(zip);
  const counties = await zips.counties(zip);
  console.log(zip, states, counties);
}
```

| ZIP code | State choice | County choice    |
| -------- | ------------ | ---------------- |
| `80203`  | Colorado     | Denver County    |
| `80002`  | Colorado     | Jefferson County |
| `80002`  | Colorado     | Adams County     |

For `80203`, fill in Colorado and Denver County. For `80002`, fill in Colorado and ask the customer to choose a county. If your form always takes the first row, a customer in Adams County gets Jefferson County.

A ZIP code can have a state record and no county record. If `states()` finds a state and `counties()` returns an empty list, use the state. Let the customer enter the county if the form needs one.

## How to read the state and county records

The `states('80203')` record gives Colorado two codes. The address uses `CO`. The government uses `08` to identify Colorado in the `fips` field.

| zip     | state | fips | name     |
| ------- | ----- | ---- | -------- |
| `80203` | `CO`  | `08` | Colorado |

In the records from `counties()`, the `county` field holds the government's code for each county. The first two digits identify the state. Both counties in `80002` start with Colorado's `08`.

| zip     | county  | name             | state |   landM2 |
| ------- | ------- | ---------------- | ----- | -------: |
| `80002` | `08059` | Jefferson County | `CO`  | 16086133 |
| `80002` | `08001` | Adams County     | `CO`  |   739004 |

Of the land in `80002`, 16.1 square kilometers lie in Jefferson County and 0.7 in Adams County. The client puts Jefferson County first because it has the most land in `80002`. The land area can't tell you which county a particular house is in.

## Find the ZIP code at a phone's location {#phone-location}

A phone gives you longitude -104.98 and latitude 39.74. To find which ZIP code area contains the phone, you need the area's boundary. A boundary is a series of points that trace the outline of the area.

The `boundaries` part holds that shape. For `80203`, the outline takes 283 points.

Zipcode Kit skips the 326 MB boundary file by default. To load all four parts, set `ZIPCODEKIT_URL` to your database address and include `boundaries` in the load command.

<div class="zipcodekit-choice">

<div data-database="elasticsearch">
<p class="zipcodekit-name">Elasticsearch</p>

```shell Load all four parts into Elasticsearch
export ZIPCODEKIT_URL='https://user:password@localhost:9200'
npx zipcodekit load --to elasticsearch --include points,states,counties,boundaries
```

</div>

<div data-database="mariadb">
<p class="zipcodekit-name">MariaDB</p>

```shell Load all four parts into MariaDB
export ZIPCODEKIT_URL='mysql://user:password@localhost:3306/mydatabase?ssl={}'
npx zipcodekit load --to mariadb --include points,states,counties,boundaries
```

</div>

<div data-database="mongodb">
<p class="zipcodekit-name">MongoDB</p>

```shell Load all four parts into MongoDB
export ZIPCODEKIT_URL='mongodb://user:password@localhost:27017/mydatabase'
npx zipcodekit load --to mongodb --include points,states,counties,boundaries
```

</div>

<div data-database="mysql">
<p class="zipcodekit-name">MySQL</p>

```shell Load all four parts into MySQL
export ZIPCODEKIT_URL='mysql://user:password@localhost:3306/mydatabase?ssl={}'
npx zipcodekit load --to mysql --include points,states,counties,boundaries
```

</div>

<div data-database="opensearch">
<p class="zipcodekit-name">OpenSearch</p>

```shell Load all four parts into OpenSearch
export ZIPCODEKIT_URL='https://user:password@localhost:9200'
npx zipcodekit load --to opensearch --include points,states,counties,boundaries
```

</div>

<div data-database="postgres">
<p class="zipcodekit-name">PostgreSQL</p>

```shell Load all four parts into PostgreSQL
export ZIPCODEKIT_URL='postgres://user:password@localhost:5432/mydatabase'
npx zipcodekit load --to postgres --include points,states,counties,boundaries
```

</div>

</div>

Once the boundaries are loaded, use `containing()` to find the area that contains the phone's location. The method never returns ZIP codes without an area. The lookup code is the same for every database.

```javascript The ZIP code at the phone's coordinates
const areas = await zips.containing({ lon: -104.98, lat: 39.74 });
console.log(areas);
```

The phone is in the area for `80203`. The nearest point is 412 meters away. It's shared by 13 Denver ZIP codes that have no area.

Among ZIP codes with an area, the nearest points are for `80264`, `80290` and `80203`, in that order. Choosing the nearest point gives you the wrong ZIP code.

## Which places and years the data covers

Zipcode Kit covers 41,202 ZIP codes across the 50 US states, Washington DC, Puerto Rico, the US Virgin Islands, Guam, American Samoa, the Northern Mariana Islands and the countries below.

Palau, the Marshall Islands and the Federated States of Micronesia are countries that use US ZIP codes. They appear in `states` as `PW`, `MH` and `FM`, in that order, and have no county records.

The US Census Bureau's 2026 data supplies coordinates, sizes and boundaries for ZIP codes with an area. The state and county matches for those areas use the Bureau's 2020 data.

GeoNames supplies locations for ZIP codes without an area. Zipcode Kit works out the tags from addresses the Internal Revenue Service publishes for US tax-exempt organizations.

The Census Bureau and IRS data are in the public domain. The published `manifest.json` lists the source of each field.

GeoNames data uses the [Creative Commons Attribution 4.0 license](https://creativecommons.org/licenses/by/4.0/). The required credit is GeoNames, https://www.geonames.org. Include that credit if you republish the data.

## Load ZIP codes into your database

[Set up Zipcode Kit for your database](/oss/zipcodekit/databases).
