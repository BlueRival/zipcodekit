## How Zipcode Kit Works {#points}

### What is a ZIP code?

A ZIP code is a five-digit US postal code. The US Postal Service uses [ZIP codes](/oss/zipcodekit/zip-codes) to sort and deliver mail. In `Denver, CO 80203`, the ZIP code is `80203`. Zipcode Kit loads ZIP codes into your own database.

### Find stores near a customer

Look up the customer's ZIP code in `points`. You'll get a point near the middle of the ZIP code area. Search for stores near that point. Two customers in the same ZIP code get the same distances to each store.

### Fill in the state and county on a form

US states are divided into counties for local government. Look up the ZIP code in `states` and `counties`. For `80203`, fill in Colorado and Denver County. For `80002`, let the person choose between Jefferson County and Adams County.

### Find the ZIP code for a phone's location

The `boundaries` data gives you the outline of each ZIP code area. Find the area that contains the phone's location. The nearest point in `points` can belong to a neighboring ZIP code.

### Install the connector for your database

Install `zipcodekit` and a connector for PostgreSQL with PostGIS, MongoDB, MySQL 8.0.26 or newer, MariaDB 10.11 or newer, Elasticsearch 9 or OpenSearch 3 or 2.x from 2.19. For PostgreSQL, run `npm install zipcodekit @zipcodekit/postgres`.

### Load ZIP codes into your database

Set the environment variable `ZIPCODEKIT_URL` to your database address. Use `--to` to tell Zipcode Kit which connector to use. For PostgreSQL, run `npx zipcodekit load --to postgres`.

### Look up ZIP codes in your app

Starting in version 0.3, each database package has an [app client](/oss/zipcodekit/client) for Node.js. Call `openClient()` with your database address to look up ZIP codes without writing queries.

### Include the outlines of ZIP code areas

Zipcode Kit loads `points`, `states` and `counties` by default. To add the 326 MB file with the outlines of ZIP code areas, use `--include points,states,counties,boundaries`.

### Choose where the data goes

Use `--database` to choose a database in PostgreSQL, MongoDB, MySQL or MariaDB. In PostgreSQL, you can also choose the schema with `--schema`. Use `--tables` to name your tables, collections or index aliases.

### Preview the changes before you load the data

Run `plan` with the same options you chose for `load`. For example, `npx zipcodekit plan --to postgres` shows which tables Zipcode Kit would create or update in PostgreSQL. The `plan` command leaves your database unchanged.

### What the load command does

Zipcode Kit sets up the tables, collections or indexes your database needs. Then it downloads the data files from GitHub. It checks each file against its published checksum. If the checksum matches, Zipcode Kit loads the file.

### Update ZIP codes while your app runs

Your app reads the old data until the new data is ready. If you stop a load early, run the same command again. PostgreSQL, MySQL, MariaDB, Elasticsearch and OpenSearch switch all parts at once. MongoDB switches one collection at a time.

### Keep all five digits as text

If you store Boston's `02108` as a number, it becomes `2108`. The lookup then fails. If someone enters a longer ZIP code called ZIP+4, such as `80203-1234`, look up only the first five digits.

### Why a ZIP code can match several states or counties

The US Postal Service assigns ZIP codes for mail delivery. Of the 33,791 ZIP codes in the US Census Bureau's 2026 data, 137 cross state lines. In all, 10,186 cross county lines. The state and county records come from 2020.

### Why a valid ZIP code can be missing

Zipcode Kit uses the US Census Bureau's estimate of the area each ZIP code covers. The map can omit codes for a single organization or rented mailboxes at a post office. Don't reject an address just because a lookup fails.
