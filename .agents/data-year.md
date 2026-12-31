# Publish the data of a new year

The data files are built from the sources in `builder/sources.json`, and published as the GitHub release `data-<year>`.
A second release in the same year has a `revision`: `data-<year>.2`.
The Census Bureau publishes a new Gazetteer in about September and new TIGER/Line boundaries in about October.

1. Open an issue and make a branch.
2. Make the two tables that are not from the Census Bureau. Download into one folder: `US.txt`, `PR.txt`, `VI.txt`,
   `GU.txt`, `AS.txt`, `MP.txt`, `FM.txt`, `MH.txt` and `PW.txt` from https://download.geonames.org/export/zip/,
   `eo1.csv` to `eo4.csv` from https://www.irs.gov/pub/irs-soi/, and the `counties` and `states` files of
   `builder/sources.json`. Run `node builder/snapshot.mts <downloads> <output>`, and publish the two files as the
   GitHub release `sources-<year>`, with the credit to GeoNames that its license asks for.
3. In `builder/sources.json`, set `year`, `revision` (1 for a new year), and the `name`, `vintage`, `url` and `sha256`
   of each source that has a new version: `shasum -a 256 <file>` of the downloaded file.
4. Build here: `node builder/build.mts <downloads> <output>`, both folders existing and outside this checkout. The build
   fails when the counts are not those in `expected`. Change `expected` only when the documents of the source
   explain the new number, and say so in the pull request.
5. After the merge: `gh workflow run data.yml`. It builds twice, compares the bytes, signs the files, and makes the
   release. A release that exists is never changed.
6. Update what the documentation says about the data: `npx vitest run test/documentation` names each example and count
   that is no longer true. Replace `test/documentation/boundary-80203.json` with the new record of `80203`, and the
   number of corners in the test.
7. Check: `gh release view data-<year>`, and
   `gh attestation verify points.ndjson.gz --repo BlueRival/zipcodekit`.

## Fix one ZIP code

`builder/overrides.json` holds what we found out about single ZIP codes. It changes the records after all the downloads
are in them, so a fix stays when a new year is built. The key is the ZIP code. Each fix has a `source`, an https address
where a person can check it, and a `reason`:

```json
{
  "72716": {
    "tags": ["single-organization"],
    "source": "https://example.com/where-it-says-so",
    "reason": "All mail goes to one company."
  }
}
```

`tags` replaces the tags. `lon` and `lat` move the point, or add a ZIP code that the data does not have. `"remove": true`
takes a ZIP code out. A fix that changes nothing stops the build: remove it then. To publish a fix within the year, raise
`revision` and follow the steps from 4.

## How the types are found

The list of the Postal Service has the type of each ZIP code. It is not a source of the data files, and no copy of it is
published: `load` downloads it on the computer of the person who runs it (`src/postal-service.ts`), sets the tags, and
adds the ZIP codes that only the list has (`src/complete.ts`).

The tags in the data files are left for the ZIP codes that are not on the list, 299 in December 2026. `tagsOf` in
`builder/postal.mts` takes one as `po-box` when it has no area, at least 3 addresses of tax-exempt organizations, and 80%
of them are PO boxes. Every other one is `standard`.

When the Postal Service changes its page or the columns of its file, `load` stops and says so, and
`npx vitest run test/documentation` fails. Fix `src/postal-service.ts` first: nobody can load until then.

## The format

A change to the records in `src/records.ts` that a reader of the files would notice raises `FORMAT` there.
