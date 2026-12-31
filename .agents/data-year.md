# Publish the data of a new year

The data files are built from the sources in `builder/sources.json`, and published as the GitHub release `data-<year>`.
A second release in the same year has a `revision`: `data-<year>.2`.
The Census Bureau publishes a new Gazetteer in about September and new TIGER/Line boundaries in about October.

1. Open an issue and make a branch.
2. Make the three tables that are not from the Census Bureau. Download into one folder: `US.txt`, `PR.txt`, `VI.txt`,
   `GU.txt`, `AS.txt`, `MP.txt`, `FM.txt`, `MH.txt` and `PW.txt` from https://download.geonames.org/export/zip/,
   `eo1.csv` to `eo4.csv` from https://www.irs.gov/pub/irs-soi/, the `counties` and `states` files of
   `builder/sources.json`, and the list of types, `zip-codes-database-FREE.csv`. Run `node builder/snapshot.mts <downloads> <output>`, and publish the files as the
   GitHub release `sources-<year>`, with the credit that the license of each source asks for. Publish `types.txt` only
   when its source allows that.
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

`types.txt` has the type of each ZIP code, and the build uses it as it is. `builder/types.mts` makes it from a CSV file with
the columns `ZipCode`, `City` and `Classification`, where the class is the letter of the Postal Service: `P` for PO boxes,
`U` for one organization, `M` for military mail, and empty for standard. The free database of
https://www.zip-codes.com/free-zip-code-database.asp has these columns.

To turn it on, add the published `types.txt` as the source `types` in `builder/sources.json` and raise `revision`.
Tried on 2026-12-31 with the list of the Postal Service: 40,903 of our 41,202 ZIP codes are on it, and each got its listed
type.

For a ZIP code that is not on the list, and for all of them while there is no source `types`, `tagsOf` in
`builder/postal.mts` reads the type from the addresses of the tax-exempt organizations, and takes every other ZIP code as
`standard`. Compared in December 2026 with the list of the Postal Service, which we may not publish:

| Tag        | ZIP codes                                                          | How many | Right |
| ---------- | ------------------------------------------------------------------ | -------- | ----- |
| `po-box`   | It has no area, at least 3 addresses, and 80% of them are PO boxes | 3,691    | 99.3% |
| `standard` | It has an area, and at least 5 different streets                   | 20,881   | 99.1% |
| `standard` | By default: it has an area, and fewer streets                      | 12,910   | 68.4% |
| `standard` | By default: it has no area, and its addresses do not show PO boxes | 3,720    | 7.7%  |

The default was decided by the owner (#114). Of the ZIP codes without an area that it gets wrong, about half belong to one
organization and half are PO boxes. The PO box rule is wrong for almost half of the ZIP codes with an area.

## The format

A change to the records in `src/records.ts` that a reader of the files would notice raises `FORMAT` there.
