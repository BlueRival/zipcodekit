// A user's file that loads zipcodekit with import. It is type checked, never run.

import { distanceKm, type GeoPoint } from 'zipcodekit';

const from: GeoPoint = { lat: 39.5, lon: -104.9 };
const km: number = distanceKm(from, { lat: 40, lon: -105 });

console.error(km);
