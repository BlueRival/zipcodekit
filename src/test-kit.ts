// The tests for connectors, as `zipcodekit/test-kit` exports them.

export {
  type ConnectorTest,
  connectorTests,
  OTHER_TABLES,
  type Place,
  type Queries,
  type TestTarget,
  TESTED_PARTS,
} from './connector-tests.ts';
export {
  type DatabaseTarget,
  databaseTests,
  type Elsewhere,
  type ReadPart,
  type RunningOut,
} from './database-tests.ts';
