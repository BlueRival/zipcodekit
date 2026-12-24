// The data that this version of the package loads. The checksum is that of manifest.json in
// the GitHub release, so the files cannot change under a version that is out.

import type { DataRelease } from './download.ts';

export const DATA_RELEASE: DataRelease = {
  url: 'https://github.com/BlueRival/zipcodekit/releases/download/data-2026/',
  manifestSha256:
    'e54000846dcfca8e546554623aa4830546ecfd785125443879aede62c10fc694',
};
