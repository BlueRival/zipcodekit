#!/bin/sh
# Installs the packed package as a user gets it, into .real/node_modules/zipcodekit, and
# puts the scripts of the real run next to it. zipcodekit needs no other package. Nothing
# is built, so no real run can load a file that is not in the packed package.
#
#   sh test/real/install-package.sh <packed package, zipcodekit-<version>.tgz>
#
# .real gets a package.json of its own. Without it the scripts would belong to the package
# of this repository, which is also named zipcodekit, and Node.js would load the files of
# the repository in place of the installed package.
set -eu
package="${1:?the packed package}"
target=.real/node_modules/zipcodekit
mkdir -p "$target"
tar -xzf "$package" -C "$target" --strip-components=1
printf '{ "private": true }\n' > .real/package.json
cp test/real/load.cjs test/real/load.mjs .real/
