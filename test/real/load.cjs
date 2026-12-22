'use strict';

// A real run of the installed package: loads it with require, as a CommonJS user does, and
// calls its functions. Any difference ends the run with an error.
//
//   node .real/load.cjs   (test/real/install-package.sh puts it there)

const assert = require('node:assert');
const { distanceKm } = require('zipcodekit');

const degree = distanceKm({ lat: 0, lon: 0 }, { lat: 0, lon: 1 });
assert.strictEqual(degree.toFixed(3), '111.195');
console.log('require loads zipcodekit');
