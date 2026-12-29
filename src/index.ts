// What a connector builds on: the interface it implements, and the records it stores.

export {
  type Connect,
  type Connector,
  ConnectorError,
  type ConnectorErrorCode,
  type Dataset,
  type Destination,
  type Load,
  type Tables,
} from './connector.ts';
export {
  type Batch,
  type BoundaryRecord,
  type CountyRecord,
  type MultiPolygon,
  type Part,
  PARTS,
  type PointRecord,
  type Position,
  type Ring,
  type StateRecord,
  type Tag,
  TAGS,
} from './records.ts';
