## How Zipcode Kit Works {#points}

### Look up ZIP codes in your own database

When someone enters a ZIP code on your form, your app can look up the county in your own database. You can run the query with your existing database driver.

Zipcode Kit creates tables in PostgreSQL and MySQL, collections in MongoDB and indexes in Elasticsearch. You don't need a Zipcode Kit account or an API key.

### Choose the connector for your database

Zipcode Kit is a command-line tool. PostgreSQL, MongoDB, MySQL and Elasticsearch each have a connector package. Install `zipcodekit` and the one connector you need.

For example, if you use PostgreSQL, run `npm install zipcodekit @zipcodekit/postgres`.

### Load the data with one command

Set the environment variable `ZIPCODEKIT_URL` to your database address so your password stays out of the command. Use `--to` to choose the connector, as in `npx zipcodekit load --to postgres`.

Zipcode Kit creates the tables and indexes. Then it downloads the files from the project's GitHub release. Before loading each file, Zipcode Kit verifies the file's checksum.

### Choose where the data goes

In PostgreSQL, MySQL and MongoDB, you can choose a database with `--database` without changing `ZIPCODEKIT_URL`. In PostgreSQL, you can also choose the schema with `--schema`.

Use `--tables` to name your tables in PostgreSQL and MySQL, collections in MongoDB or index aliases in Elasticsearch. For example, `--tables points=zip_points` tells MySQL to put the coordinates in `zip_points`.

To see what Zipcode Kit would change, run `plan` with the same options you chose for `load`. For example, `npx zipcodekit plan --to postgres --schema geo` shows the changes to the `geo` schema. The command leaves your database unchanged.

### Choose which data to load

By default, Zipcode Kit loads `points`, `states` and `counties`. The `points` file gives you the longitude, latitude, land area and water area of each ZIP code. For all four files, use `--include points,states,counties,boundaries`.

The US Census Bureau's 2026 data covers 33,791 ZIP codes. The state and county records come from 2020. For each ZIP code, you get one row per state and one per county. In all, 137 ZIP codes cross state lines and 10,186 cross county lines.

### Update ZIP codes while your app runs

Your app reads the old data until Zipcode Kit finishes loading the new data. PostgreSQL, MySQL and Elasticsearch switch all the parts at once. MongoDB switches one collection at a time.

If you stop a load halfway through, your app still has the old data. Run the same command again to finish the update.

### Find nearby ZIP codes or the one you're in

To find nearby ZIP codes, you only need the 0.7 MB `points` file. Your database measures the distance to one point per ZIP code. The nearest point can belong to a neighboring ZIP code.

To find the ZIP code area that contains your location, load the 326 MB `boundaries` file. Your database can then check your coordinates against the shape of each area.

### Why some ZIP codes are missing

The US Postal Service doesn't publish ZIP code boundaries. The Census Bureau uses addresses in each census block to estimate where the boundaries are.

Some ZIP codes serve only PO boxes or a single large organization. A ZIP code without an area doesn't appear in the Census Bureau's data.
