/** A place on the earth, in degrees. North and east are positive. */
export interface GeoPoint {
  /** Latitude, -90 to 90. */
  readonly lat: number;
  /** Longitude, -180 to 180. */
  readonly lon: number;
}

// The mean radius of the WGS 84 ellipsoid: (2 * 6378.137 + 6356.752314) / 3.
const EARTH_RADIUS_KM = 6371.0088;

const DEGREES_PER_HALF_TURN = 180;

const toRadians = (degrees: number): number =>
  (degrees * Math.PI) / DEGREES_PER_HALF_TURN;

const squaredSineOfHalf = (radians: number): number =>
  Math.sin(radians / 2) ** 2;

/**
 * The distance between two places along the surface of the earth, in kilometers. It treats
 * the earth as a sphere (the haversine formula).
 */
export function distanceKm(from: GeoPoint, to: GeoPoint): number {
  const lat = squaredSineOfHalf(toRadians(to.lat - from.lat));
  const lon = squaredSineOfHalf(toRadians(to.lon - from.lon));
  const haversine =
    lat + Math.cos(toRadians(from.lat)) * Math.cos(toRadians(to.lat)) * lon;
  // Rounding can put the value of two opposite places just above 1, which has no arcsine.
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(Math.min(1, haversine)));
}
