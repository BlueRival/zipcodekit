// Puts the rings of one shape together as polygons. A shapefile lists the rings of a shape in
// any order: an outer ring runs clockwise, a hole counterclockwise. GeoJSON groups each outer
// ring with its holes, and runs them the other way (RFC 7946, 3.1.6).

/** Longitude, then latitude, in degrees. */
export type Position = readonly [lon: number, lat: number];

/** A closed line: the last position is the first one again. */
export type Ring = readonly Position[];

/** The area of one ZIP, as GeoJSON writes it. */
export interface MultiPolygon {
  readonly type: 'MultiPolygon';
  readonly coordinates: readonly (readonly Ring[])[];
}

interface Box {
  readonly west: number;
  readonly south: number;
  readonly east: number;
  readonly north: number;
}

interface Outer {
  readonly ring: Ring;
  readonly box: Box;
  readonly size: number;
}

// Each side of a ring: where it starts and where it ends.
function* sides(ring: Ring): Generator<readonly [Position, Position]> {
  let from = ring.at(-1);
  for (const to of ring) {
    if (from !== undefined) {
      yield [from, to];
    }
    from = to;
  }
}

// Twice the area that a ring encloses: below zero when it runs clockwise. The positions are
// taken from the first one on, because small differences of large numbers lose digits.
function doubleArea(ring: Ring): number {
  const [x0, y0] = ring[0] ?? [0, 0];
  let sum = 0;
  for (const [[x1, y1], [x2, y2]] of sides(ring)) {
    sum += (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
  }
  return sum;
}

function boxOf(ring: Ring): Box {
  let [west, south, east, north] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of ring) {
    west = Math.min(west, x);
    south = Math.min(south, y);
    east = Math.max(east, x);
    north = Math.max(north, y);
  }
  return { west, south, east, north };
}

const isInBox = (inner: Box, around: Box): boolean =>
  inner.west >= around.west &&
  inner.south >= around.south &&
  inner.east <= around.east &&
  inner.north <= around.north;

// Whether a line from the position to the east crosses the ring an odd number of times.
function isInRing([x, y]: Position, ring: Ring): boolean {
  let inside = false;
  for (const [[x1, y1], [x2, y2]] of sides(ring)) {
    if (y1 > y !== y2 > y && x < x1 + ((y - y1) / (y2 - y1)) * (x2 - x1)) {
      inside = !inside;
    }
  }
  return inside;
}

// A hole may touch the ring around it, so a single position does not decide.
const isMostlyIn = (hole: Ring, ring: Ring): boolean =>
  hole.filter(position => isInRing(position, ring)).length * 2 > hole.length;

// The smallest outer ring around a hole: an island in a lake lies in two.
function outerAround(hole: Ring, outers: readonly Outer[]): Outer {
  const box = boxOf(hole);
  const [around] = outers
    .filter(outer => isInBox(box, outer.box) && isMostlyIn(hole, outer.ring))
    .toSorted((one, other) => one.size - other.size);
  if (around === undefined) {
    throw new Error(`A hole at ${String(hole[0])} is in no outer ring.`);
  }
  return around;
}

/** The polygons that the rings of one shape draw, in the order of their outer rings. */
export function toMultiPolygon(rings: readonly Ring[]): MultiPolygon {
  const outers: readonly Outer[] = rings
    .filter(ring => doubleArea(ring) < 0)
    .map(ring => ({ ring, box: boxOf(ring), size: -doubleArea(ring) }));
  const holes = new Map<Outer, Ring[]>(outers.map(outer => [outer, []]));
  for (const ring of rings.filter(each => doubleArea(each) >= 0)) {
    holes.get(outerAround(ring, outers))?.push(ring);
  }
  return {
    type: 'MultiPolygon',
    coordinates: outers.map(outer =>
      [outer.ring, ...(holes.get(outer) ?? [])].map(ring => ring.toReversed()),
    ),
  };
}
