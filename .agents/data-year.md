# Publish the data of a new year

The data files are built from the sources in `builder/sources.json`, and published as the GitHub release `data-<year>`.
The Census Bureau publishes a new Gazetteer in about September and new TIGER/Line boundaries in about October.

1. Open an issue and make a branch.
2. In `builder/sources.json`, set `year`, and the `name`, `vintage`, `url` and `sha256` of each source that has a new
   version: `shasum -a 256 <file>` of the file downloaded from the Census Bureau.
3. Build here: `node builder/build.mts <downloads> <output>`, both folders existing and outside this checkout. The build
   fails when the counts are not those in `expected`. Change `expected` only when the Census Bureau's own documents
   explain the new number, and say so in the pull request.
4. After the merge: `gh workflow run data.yml`. It builds twice, compares the bytes, signs the files, and makes the
   release. A release that exists is never changed.
5. Check: `gh release view data-<year>`, and
   `gh attestation verify points.ndjson.gz --repo BlueRival/zipcodekit`.

A change to the records in `builder/records.mts` that a reader of the files would notice raises `FORMAT` there.
