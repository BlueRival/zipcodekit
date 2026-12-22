import assert from 'node:assert/strict';
import * as fc from 'fast-check';
import { describe, it } from 'vitest';
import { distanceKm, type GeoPoint } from '../../src/index.js';

// Half the circumference of a sphere with the mean radius of the earth.
const HALF_WAY_ROUND_KM = 20_015.1144;
const TOLERANCE_KM = 0.001;

const point: fc.Arbitrary<GeoPoint> = fc.record({
  lat: fc.double({ min: -90, max: 90, noNaN: true }),
  lon: fc.double({ min: -180, max: 180, noNaN: true }),
});

function assertKm(measured: number, expected: number): void {
  assert.ok(
    Math.abs(measured - expected) < TOLERANCE_KM,
    `measured ${String(measured)} km, expected ${String(expected)} km`,
  );
}

describe('distanceKm', () => {
  it('measures a quarter of the way round, from the equator to a pole', () => {
    assertKm(
      distanceKm({ lat: 0, lon: 0 }, { lat: 90, lon: 0 }),
      HALF_WAY_ROUND_KM / 2,
    );
  });

  it('measures a degree of longitude at 60 degrees north as half of one at the equator', () => {
    assertKm(distanceKm({ lat: 0, lon: 0 }, { lat: 0, lon: 1 }), 111.1951);
    assertKm(distanceKm({ lat: 60, lon: 0 }, { lat: 60, lon: 1 }), 55.5969);
  });

  it('takes the short way across the 180th meridian', () => {
    assertKm(
      distanceKm({ lat: 0, lon: 179.5 }, { lat: 0, lon: -179.5 }),
      111.1951,
    );
  });

  it('is the same both ways, and never more than half way round', async () => {
    await fc.assert(
      fc.property(point, point, (from, to) => {
        const there = distanceKm(from, to);
        assertKm(there, distanceKm(to, from));
        assert.ok(there >= 0 && there <= HALF_WAY_ROUND_KM + TOLERANCE_KM);
      }),
    );
  });

  it('is half way round for opposite places whose rounding goes above 1', () => {
    assertKm(
      distanceKm({ lat: 30.00444, lon: 0 }, { lat: -30.004439995, lon: 180 }),
      HALF_WAY_ROUND_KM,
    );
  });
});
