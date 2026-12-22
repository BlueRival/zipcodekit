// A user's file that loads zipcodekit with require. It is type checked, never run.

import zipcodekit = require('zipcodekit');

const from: zipcodekit.GeoPoint = { lat: 39.5, lon: -104.9 };
const km: number = zipcodekit.distanceKm(from, { lat: 40, lon: -105 });

console.error(km);
