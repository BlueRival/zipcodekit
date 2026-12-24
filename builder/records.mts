// The records of the data files. Each line of a file is one of them, as JSON. A change here
// that a reader of the files would notice raises FORMAT.

import type { MultiPolygon } from './polygons.mts';

/** The version of the format of the files. */
export const FORMAT = 1;

/** Areas in square meters. */
interface Areas {
  readonly landM2: number;
  readonly waterM2: number;
}

/** A point inside the ZIP, in degrees, and the size of the ZIP. */
export interface PointRecord extends Areas {
  readonly zip: string;
  readonly lon: number;
  readonly lat: number;
}

/** A state that the ZIP is in, and how much of the ZIP is there. */
export interface StateRecord extends Areas {
  readonly zip: string;
  /** The two letters of the state. */
  readonly state: string;
  /** The two digits of the state. */
  readonly fips: string;
  readonly name: string;
}

/** A county that the ZIP is in, and how much of the ZIP is there. */
export interface CountyRecord extends Areas {
  readonly zip: string;
  /** The five digits of the county. */
  readonly county: string;
  readonly name: string;
  /** The two letters of its state. */
  readonly state: string;
}

/** The area of the ZIP. */
export interface BoundaryRecord {
  readonly zip: string;
  readonly geometry: MultiPolygon;
}
