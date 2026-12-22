// A real run of the installed package: loads it with import, as an ECMAScript module user
// does, and calls its functions. Any difference ends the run with an error.
//
//   node .real/load.mjs   (test/real/install-package.sh puts it there)

import assert from 'node:assert';
import { distanceKm } from 'zipcodekit';

const degree = distanceKm({ lat: 0, lon: 0 }, { lat: 0, lon: 1 });
assert.strictEqual(degree.toFixed(3), '111.195');
console.log('import loads zipcodekit');
