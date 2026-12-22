// Wrong uses of zipcodekit that must not compile. Each ends with a comment that says so,
// and lint/must-not-compile.mts checks that the compiler reports an error on each such line
// and on no other. It is type checked, never run.

import { distanceKm, type GeoPoint } from 'zipcodekit';

const from: GeoPoint = { lat: 39.5, lon: -104.9 };

distanceKm(from); // does not compile: the second place is missing
distanceKm(from, { lat: 40 }); // does not compile: the longitude is missing
distanceKm(from, { lat: '40', lon: '-105' }); // does not compile: degrees are numbers
