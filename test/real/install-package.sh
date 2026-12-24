#!/bin/sh
# Installs the packed package as a user gets it: unpacked into .real/node_modules/zipcodekit,
# with the packages it needs, and no development package. Nothing is built, and no script of a
# package runs, so no real run can load a file that is not in the packed package.
#
#   sh test/real/install-package.sh <packed package, zipcodekit-<version>.tgz>
#
# npm ci, with the lock file of the repository, installs exactly the versions in the lock
# file, checked against their hashes, and fails when the package.json in the package differs.
#
# .real gets a package.json of its own. Without it the script of the real run would belong to
# the package of this repository, which is also named zipcodekit, and Node.js would load the
# files of the repository in place of the installed package.
set -eu
package="${1:?the packed package}"
target=.real/node_modules/zipcodekit
mkdir -p "$target"
tar -xzf "$package" -C "$target" --strip-components=1
cp package-lock.json "$target/"
npm ci --prefix "$target" --omit=dev --ignore-scripts
printf '{ "private": true }\n' > .real/package.json
cp test/real/run.mjs .real/
