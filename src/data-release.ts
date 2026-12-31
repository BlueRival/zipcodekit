// The data that this version of the package loads. The checksum is that of manifest.json in
// the GitHub release, so the files cannot change under a version that is out.

import type { DataRelease } from './download.ts';

export const DATA_RELEASE: DataRelease = {
  url: 'https://github.com/BlueRival/zipcodekit/releases/download/data-2026.3/',
  manifestSha256:
    '99e2cd23e82d05c07b8ab74bc3f9e4d4f9fea3591558d2a59e18f7e7e7980557',
};
