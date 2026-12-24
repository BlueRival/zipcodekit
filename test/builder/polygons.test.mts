// Rings of a shapefile, put together as the polygons of GeoJSON.

import assert from 'node:assert/strict';
import { describe, it } from 'vitest';
import { toMultiPolygon } from '../../builder/polygons.mts';
import type { Ring } from '../../src/records.ts';

// A square from (x, y), clockwise, as a shapefile stores an outer ring.
const outer = (x: number, y: number, size: number): Ring => [
  [x, y],
  [x, y + size],
  [x + size, y + size],
  [x + size, y],
  [x, y],
];

// The same square counterclockwise, as a shapefile stores a hole.
const hole = (x: number, y: number, size: number): Ring =>
  outer(x, y, size).toReversed();

describe('toMultiPolygon', () => {
  it('turns an outer ring counterclockwise, as GeoJSON asks', () => {
    assert.deepEqual(toMultiPolygon([outer(0, 0, 4)]), {
      type: 'MultiPolygon',
      coordinates: [[hole(0, 0, 4)]],
    });
  });

  it('puts a hole in the outer ring around it, whatever the order', () => {
    assert.deepEqual(
      toMultiPolygon([hole(11, 1, 1), outer(0, 0, 4), outer(10, 0, 4)])
        .coordinates,
      [[hole(0, 0, 4)], [hole(10, 0, 4), outer(11, 1, 1)]],
    );
  });

  it('gives the hole of an island in a lake to the island', () => {
    assert.deepEqual(
      toMultiPolygon([
        outer(0, 0, 10),
        hole(1, 1, 8),
        outer(2, 2, 6),
        hole(3, 3, 1),
      ]).coordinates,
      [
        [hole(0, 0, 10), outer(1, 1, 8)],
        [hole(2, 2, 6), outer(3, 3, 1)],
      ],
    );
  });

  it('puts a hole that touches the outer ring in it', () => {
    assert.deepEqual(
      toMultiPolygon([
        outer(0, 0, 4),
        [
          [0, 2],
          [2, 1],
          [2, 3],
          [0, 2],
        ],
      ]).coordinates.map(polygon => polygon.length),
      [2],
    );
  });

  it('refuses a hole that no outer ring holds', () => {
    assert.throws(
      () => toMultiPolygon([outer(0, 0, 4), hole(20, 20, 1)]),
      /A hole at 20,20 is in no outer ring/u,
    );
  });
});
