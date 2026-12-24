// The data that this version of the package loads. The checksum is that of manifest.json in
// the GitHub release, so the files cannot change under a version that is out.

import type { DataRelease } from './download.ts';

export const DATA_RELEASE: DataRelease = {
  url: 'https://github.com/BlueRival/zipcodekit/releases/download/data-2026/',
  manifestSha256:
    '5aab0c8c7d8f7d2c52a145c4ebeab0b6a2d393ce6e98f2f52acc79b998110fcf',
};
