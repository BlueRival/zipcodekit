// The data that this version of the package loads. The checksum is that of manifest.json in
// the GitHub release, so the files cannot change under a version that is out.

import type { DataRelease } from './download.ts';

export const DATA_RELEASE: DataRelease = {
  url: 'https://github.com/BlueRival/zipcodekit/releases/download/data-2026.2/',
  manifestSha256:
    'd6dc6e47d15ad53a8571a00f2aabd13483662415c23991334426e7be65bb553d',
};
