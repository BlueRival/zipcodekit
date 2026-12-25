## How Zipcode Kit Works {#points}

### Look up US ZIP codes in your own database

Zipcode Kit loads US ZIP code data into the database your app already uses. When someone enters a ZIP code on a form, your app can look up every county that ZIP code covers.

### Install the connector for your database

You can load ZIP codes into PostgreSQL with PostGIS, MySQL 8.0.26 or newer, MongoDB or Elasticsearch 9. Install `zipcodekit` and your database's connector. For PostgreSQL, run `npm install zipcodekit @zipcodekit/postgres`.

### Load the data with one command

Set the environment variable `ZIPCODEKIT_URL` to your database address. Use `--to` to tell Zipcode Kit which connector to use. For PostgreSQL, run `npx zipcodekit load --to postgres`.

### What the load command does

Zipcode Kit sets up the tables, collections or indexes your database needs. Then it downloads the data files from GitHub. It checks each file against its published checksum. If the checksum matches, Zipcode Kit loads the file.

### Choose where the data goes

Use `--database` to choose a database in PostgreSQL, MySQL or MongoDB. In PostgreSQL, you can also choose the schema with `--schema`. Use `--tables` to name your tables, collections or index aliases.

### Preview the changes before you load the data

Run `plan` with the same options you chose for `load`. For example, `npx zipcodekit plan --to postgres` shows which tables Zipcode Kit would create or update in PostgreSQL. The `plan` command leaves your database unchanged.

### Choose whether to include ZIP code boundaries

Zipcode Kit loads `points`, `states` and `counties` by default. The states and counties are the ones the Census Bureau used in 2020. To add the shape of each ZIP code area, use `--include points,states,counties,boundaries`.

### One ZIP code can cover several counties or states

The US Census Bureau's 2026 data covers 33,791 ZIP codes. Of those, 137 are in more than one state. In all, 10,186 ZIP codes are in more than one county.

### Update ZIP codes while your app runs

Your app keeps reading the old data while Zipcode Kit loads the new data. PostgreSQL, MySQL and Elasticsearch switch to the new data all at once. MongoDB switches one collection at a time.

### What happens if you stop a load

If you stop a load halfway through, your app can still read the old data. Run the same command again to finish the update.

### Find nearby ZIP codes or the area that contains a point

For nearby searches, your app uses the coordinates in `points` to measure the distance to one point per ZIP code. The nearest point can belong to a neighboring ZIP code. Use `boundaries` to find which area contains your location.

### Why some ZIP codes are missing

Zipcode Kit uses the ZIP code areas the US Census Bureau draws on a map. The Census Bureau leaves out ZIP codes that don't cover an area. Some of those ZIP codes serve only PO boxes or a single large organization.
